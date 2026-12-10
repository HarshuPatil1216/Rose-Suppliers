package com.prashantrose.service;

import com.prashantrose.dto.BusinessDtos.*;
import com.prashantrose.entity.*;
import com.prashantrose.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class ReportService {

    private final SaleRepository saleRepository;
    private final InvoiceRepository invoiceRepository;
    private final PaymentRepository paymentRepository;
    private final ShopRepository shopRepository;
    private final ExpenseRepository expenseRepository;
    private final MedicinePurchaseRepository purchaseRepository;
    private final LedgerService ledgerService;
    private final ExpenseService expenseService;
    private final MedicineService medicineService;

    public ReportService(
            SaleRepository saleRepository,
            InvoiceRepository invoiceRepository,
            PaymentRepository paymentRepository,
            ShopRepository shopRepository,
            ExpenseRepository expenseRepository,
            MedicinePurchaseRepository purchaseRepository,
            LedgerService ledgerService,
            ExpenseService expenseService,
            MedicineService medicineService) {
        this.saleRepository = saleRepository;
        this.invoiceRepository = invoiceRepository;
        this.paymentRepository = paymentRepository;
        this.shopRepository = shopRepository;
        this.expenseRepository = expenseRepository;
        this.purchaseRepository = purchaseRepository;
        this.ledgerService = ledgerService;
        this.expenseService = expenseService;
        this.medicineService = medicineService;
    }

    @Transactional(readOnly = true)
    public DashboardResponse getDashboard() {
        LocalDate today = LocalDate.now();
        LocalDate monthStart = today.withDayOfMonth(1);
        LocalDate monthEnd = today.withDayOfMonth(today.lengthOfMonth());
        LocalDate fourteenDaysAgo = today.minusDays(13);
        LocalDate sixMonthsStart = today.minusMonths(5).withDayOfMonth(1);

        List<Sale> allSales = saleRepository.findByDeletedFalseOrderBySaleDateDescSaleTimeDescIdDesc();
        List<Payment> allPayments = paymentRepository.findByDeletedFalseOrderByPaymentDateDescPaymentTimeDescIdDesc();
        List<Expense> allExpenses = expenseRepository.findByDeletedFalseOrderByExpenseDateDescIdDesc();
        List<MedicinePurchase> allPurchases = purchaseRepository.findByDeletedFalseOrderByPurchaseDateDescIdDesc();
        List<Shop> allShops = shopRepository.findAllByOrderByShopNameAsc();

        BigDecimal todaySales = BigDecimal.ZERO;
        BigDecimal todayFlowers = BigDecimal.ZERO;
        BigDecimal todayBundles = BigDecimal.ZERO;
        BigDecimal monthlySales = BigDecimal.ZERO;
        BigDecimal totalFlowers = BigDecimal.ZERO;
        BigDecimal totalBundles = BigDecimal.ZERO;

        for (Sale s : allSales) {
            if (s.getSaleDate().equals(today)) {
                todaySales = todaySales.add(s.getFinalAmount());
            }
            if (!s.getSaleDate().isBefore(monthStart) && !s.getSaleDate().isAfter(monthEnd)) {
                monthlySales = monthlySales.add(s.getFinalAmount());
            }
            for (SaleItem item : s.getItems()) {
                boolean isFlowers = "FLOWERS".equalsIgnoreCase(item.getUnit());
                if (isFlowers) {
                    totalFlowers = totalFlowers.add(item.getQuantity());
                    if (s.getSaleDate().equals(today)) todayFlowers = todayFlowers.add(item.getQuantity());
                } else {
                    totalBundles = totalBundles.add(item.getQuantity());
                    if (s.getSaleDate().equals(today)) todayBundles = todayBundles.add(item.getQuantity());
                }
            }
        }

        BigDecimal todayIncome = allPayments.stream()
                .filter(p -> p.getPaymentDate().equals(today))
                .map(Payment::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal todayExpenses = sumExpensesInRange(allExpenses, allPurchases, today, today);
        BigDecimal monthlyExpenses = sumExpensesInRange(allExpenses, allPurchases, monthStart, monthEnd);
        BigDecimal monthlyProfit = monthlySales.subtract(monthlyExpenses);

        long totalShops = allShops.size();
        long activeShops = allShops.stream().filter(s -> "ACTIVE".equals(s.getStatus())).count();

        BigDecimal totalPending = BigDecimal.ZERO;
        for (Shop shop : allShops) {
            BigDecimal bal = ledgerService.getCurrentOutstanding(shop.getId());
            if (bal.compareTo(BigDecimal.ZERO) > 0) {
                totalPending = totalPending.add(bal);
            }
        }

        // Daily Sales Graph (last 14 days)
        DateTimeFormatter dayFmt = DateTimeFormatter.ofPattern("dd MMM", Locale.ENGLISH);
        List<DailyChartPoint> dailyGraph = new ArrayList<>();
        for (LocalDate d = fourteenDaysAgo; !d.isAfter(today); d = d.plusDays(1)) {
            final LocalDate cur = d;
            BigDecimal dSales = BigDecimal.ZERO;
            BigDecimal dFlowers = BigDecimal.ZERO;
            BigDecimal dBundles = BigDecimal.ZERO;
            for (Sale s : allSales) {
                if (s.getSaleDate().equals(cur)) {
                    dSales = dSales.add(s.getFinalAmount());
                    for (SaleItem item : s.getItems()) {
                        if ("FLOWERS".equalsIgnoreCase(item.getUnit())) {
                            dFlowers = dFlowers.add(item.getQuantity());
                        } else {
                            dBundles = dBundles.add(item.getQuantity());
                        }
                    }
                }
            }
            BigDecimal dIncome = allPayments.stream()
                    .filter(p -> p.getPaymentDate().equals(cur))
                    .map(Payment::getAmount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal dExp = sumExpensesInRange(allExpenses, allPurchases, cur, cur);
            dailyGraph.add(new DailyChartPoint(
                    cur.toString(),
                    cur.format(dayFmt),
                    scale(dSales),
                    scale(dIncome),
                    scale(dExp),
                    scale(dFlowers),
                    scale(dBundles)
            ));
        }

        // Monthly Graph (last 6 months)
        DateTimeFormatter monthFmt = DateTimeFormatter.ofPattern("MMM yyyy", Locale.ENGLISH);
        List<MonthlyChartPoint> monthlyGraph = new ArrayList<>();
        YearMonth startYm = YearMonth.from(sixMonthsStart);
        YearMonth endYm = YearMonth.from(today);
        for (YearMonth ym = startYm; !ym.isAfter(endYm); ym = ym.plusMonths(1)) {
            LocalDate from = ym.atDay(1);
            LocalDate to = ym.atEndOfMonth();
            BigDecimal mSales = allSales.stream()
                    .filter(s -> !s.getSaleDate().isBefore(from) && !s.getSaleDate().isAfter(to))
                    .map(Sale::getFinalAmount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal mIncome = allPayments.stream()
                    .filter(p -> !p.getPaymentDate().isBefore(from) && !p.getPaymentDate().isAfter(to))
                    .map(Payment::getAmount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal mExp = sumExpensesInRange(allExpenses, allPurchases, from, to);
            BigDecimal mProfit = mSales.subtract(mExp);
            monthlyGraph.add(new MonthlyChartPoint(
                    ym.toString(),
                    ym.format(monthFmt),
                    scale(mSales),
                    scale(mIncome),
                    scale(mExp),
                    scale(mProfit)
            ));
        }

        List<ShopSalesChartPoint> shopWise = buildShopWiseReport(allShops, allSales, allPayments);
        List<ProductSalesChartPoint> productWise = buildProductWiseReport(allSales);
        List<InvoiceDto> recentInvoices = invoiceRepository
                .findByDeletedFalseOrderByInvoiceDateDescInvoiceTimeDescIdDesc()
                .stream()
                .limit(6)
                .map(InvoiceMapper::toDto)
                .toList();

        return new DashboardResponse(
                scale(todaySales),
                scale(todayFlowers),
                scale(todayBundles),
                scale(todayIncome),
                scale(todayExpenses),
                scale(monthlySales),
                scale(monthlyExpenses),
                scale(monthlyProfit),
                totalShops,
                activeShops,
                scale(totalPending),
                scale(totalFlowers),
                scale(totalBundles),
                dailyGraph,
                monthlyGraph,
                shopWise,
                productWise,
                recentInvoices
        );
    }

    @Transactional(readOnly = true)
    public ProfitLossReport getProfitLoss(LocalDate fromDate, LocalDate toDate) {
        LocalDate from = fromDate != null ? fromDate : LocalDate.now().withDayOfMonth(1);
        LocalDate to = toDate != null ? toDate : LocalDate.now();

        List<Sale> sales = saleRepository.findByDeletedFalseAndSaleDateBetweenOrderBySaleDateDescSaleTimeDescIdDesc(from, to);
        List<Payment> payments = paymentRepository.findByDeletedFalseAndPaymentDateBetweenOrderByPaymentDateDescPaymentTimeDescIdDesc(from, to);
        List<Expense> expenses = expenseRepository.findByDeletedFalseAndExpenseDateBetweenOrderByExpenseDateDescIdDesc(from, to);
        List<MedicinePurchase> purchases = purchaseRepository.findByDeletedFalseAndPurchaseDateBetweenOrderByPurchaseDateDescIdDesc(from, to);
        List<Shop> shops = shopRepository.findAllByOrderByShopNameAsc();

        BigDecimal totalSales = sales.stream().map(Sale::getFinalAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalPaymentsReceived = payments.stream().map(Payment::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal outstandingReceivables = BigDecimal.ZERO;
        for (Shop s : shops) {
            BigDecimal bal = ledgerService.getCurrentOutstanding(s.getId());
            if (bal.compareTo(BigDecimal.ZERO) > 0) {
                outstandingReceivables = outstandingReceivables.add(bal);
            }
        }

        BigDecimal medicinePurchaseTotal = purchases.stream()
                .map(MedicinePurchase::getTotalAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        Map<String, BigDecimal> categoryTotals = new LinkedHashMap<>();
        if (medicinePurchaseTotal.compareTo(BigDecimal.ZERO) > 0) {
            categoryTotals.put("MEDICINE_FERTILIZER_PURCHASES", scale(medicinePurchaseTotal));
        }

        BigDecimal directMedFert = BigDecimal.ZERO;
        BigDecimal farmMaintenance = BigDecimal.ZERO;
        BigDecimal otherExpenses = BigDecimal.ZERO;

        for (Expense e : expenses) {
            String cat = e.getCategory();
            categoryTotals.merge(cat, e.getAmount(), BigDecimal::add);
            if ("FERTILIZERS".equals(cat) || "MEDICINES".equals(cat)) {
                directMedFert = directMedFert.add(e.getAmount());
            } else if ("FARM_MAINTENANCE".equals(cat)) {
                farmMaintenance = farmMaintenance.add(e.getAmount());
            } else {
                otherExpenses = otherExpenses.add(e.getAmount());
            }
        }

        BigDecimal totalMedAndFert = medicinePurchaseTotal.add(directMedFert);
        BigDecimal totalFarm = totalMedAndFert.add(farmMaintenance);
        BigDecimal totalExpenses = totalFarm.add(otherExpenses);
        BigDecimal netProfit = totalSales.subtract(totalExpenses);
        BigDecimal netCashFlow = totalPaymentsReceived.subtract(totalExpenses);

        List<CategoryBreakdown> breakdown = categoryTotals.entrySet().stream()
                .map(en -> new CategoryBreakdown(en.getKey(), scale(en.getValue())))
                .toList();

        return new ProfitLossReport(
                from,
                to,
                scale(totalSales),
                scale(totalPaymentsReceived),
                scale(outstandingReceivables),
                scale(totalMedAndFert),
                scale(farmMaintenance),
                scale(totalFarm),
                scale(otherExpenses),
                scale(totalExpenses),
                scale(netProfit),
                scale(netCashFlow),
                breakdown
        );
    }

    @Transactional(readOnly = true)
    public ComprehensiveReportDto getComprehensiveReport(LocalDate fromDate, LocalDate toDate) {
        LocalDate from = fromDate != null ? fromDate : LocalDate.now().withDayOfMonth(1);
        LocalDate to = toDate != null ? toDate : LocalDate.now();

        ProfitLossReport pl = getProfitLoss(from, to);
        List<Shop> shops = shopRepository.findAllByOrderByShopNameAsc();
        List<Sale> sales = saleRepository.findByDeletedFalseAndSaleDateBetweenOrderBySaleDateDescSaleTimeDescIdDesc(from, to);
        List<Payment> payments = paymentRepository.findByDeletedFalseAndPaymentDateBetweenOrderByPaymentDateDescPaymentTimeDescIdDesc(from, to);
        List<Expense> expenses = expenseRepository.findByDeletedFalseAndExpenseDateBetweenOrderByExpenseDateDescIdDesc(from, to);
        List<MedicinePurchase> purchases = purchaseRepository.findByDeletedFalseAndPurchaseDateBetweenOrderByPurchaseDateDescIdDesc(from, to);

        List<ShopSalesChartPoint> shopWise = buildShopWiseReport(shops, sales, payments);
        List<ProductSalesChartPoint> productWise = buildProductWiseReport(sales);

        Map<String, BigDecimal> methodMap = new LinkedHashMap<>();
        for (Payment p : payments) {
            methodMap.merge(p.getPaymentMethod(), p.getAmount(), BigDecimal::add);
        }
        List<CategoryBreakdown> paymentMethodReport = methodMap.entrySet().stream()
                .map(en -> new CategoryBreakdown(en.getKey(), scale(en.getValue())))
                .toList();

        List<ExpenseDto> expenseDtos = expenses.stream().map(expenseService::toDto).toList();
        List<MedicinePurchaseDto> purchaseDtos = purchases.stream().map(medicineService::toPurchaseDto).toList();
        List<PaymentDto> paymentDtos = payments.stream().map(PaymentMapper::toDto).toList();
        List<SaleDto> saleDtos = sales.stream().map(s -> new SaleDto(
                s.getId(),
                s.getTransactionId(),
                s.getShop().getId(),
                s.getShop().getShopName(),
                s.getSaleDate(),
                s.getSaleTime(),
                s.getSubtotal(),
                s.getDiscount(),
                s.getFinalAmount(),
                s.getPaymentReceived(),
                s.getPaymentMethod(),
                s.getRemainingBalance(),
                s.getNotes(),
                null,
                null,
                SaleService.resolvePaymentStatus(s.getFinalAmount(), s.getPaymentReceived()),
                s.getItems().stream().map(InvoiceMapper::toItemDto).toList()
        )).toList();

        return new ComprehensiveReportDto(
                from,
                to,
                pl,
                shopWise,
                productWise,
                paymentMethodReport,
                expenseDtos,
                purchaseDtos,
                paymentDtos,
                saleDtos
        );
    }

    private BigDecimal sumExpensesInRange(
            List<Expense> expenses,
            List<MedicinePurchase> purchases,
            LocalDate from,
            LocalDate to) {
        BigDecimal exp = expenses.stream()
                .filter(e -> !e.getExpenseDate().isBefore(from) && !e.getExpenseDate().isAfter(to))
                .map(Expense::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal med = purchases.stream()
                .filter(p -> !p.getPurchaseDate().isBefore(from) && !p.getPurchaseDate().isAfter(to))
                .map(MedicinePurchase::getTotalAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        return exp.add(med);
    }

    private List<ShopSalesChartPoint> buildShopWiseReport(List<Shop> shops, List<Sale> sales, List<Payment> payments) {
        Map<Long, BigDecimal> salesMap = new HashMap<>();
        for (Sale s : sales) {
            salesMap.merge(s.getShop().getId(), s.getFinalAmount(), BigDecimal::add);
        }
        Map<Long, BigDecimal> payMap = new HashMap<>();
        for (Payment p : payments) {
            payMap.merge(p.getShop().getId(), p.getAmount(), BigDecimal::add);
        }
        List<ShopSalesChartPoint> list = new ArrayList<>();
        for (Shop shop : shops) {
            BigDecimal sAmt = salesMap.getOrDefault(shop.getId(), BigDecimal.ZERO);
            BigDecimal pAmt = payMap.getOrDefault(shop.getId(), BigDecimal.ZERO);
            BigDecimal out = ledgerService.getCurrentOutstanding(shop.getId());
            if (sAmt.compareTo(BigDecimal.ZERO) > 0 || pAmt.compareTo(BigDecimal.ZERO) > 0 || out.compareTo(BigDecimal.ZERO) > 0) {
                list.add(new ShopSalesChartPoint(shop.getId(), shop.getShopName(), scale(sAmt), scale(pAmt), scale(out)));
            }
        }
        list.sort((a, b) -> b.totalSales().compareTo(a.totalSales()));
        return list;
    }

    private List<ProductSalesChartPoint> buildProductWiseReport(List<Sale> sales) {
        Map<String, BigDecimal[]> map = new LinkedHashMap<>();
        for (Sale s : sales) {
            for (SaleItem item : s.getItems()) {
                BigDecimal[] vals = map.computeIfAbsent(item.getProductName(),
                        k -> new BigDecimal[]{BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO});
                if ("FLOWERS".equalsIgnoreCase(item.getUnit())) {
                    vals[0] = vals[0].add(item.getQuantity());
                } else {
                    vals[1] = vals[1].add(item.getQuantity());
                }
                vals[2] = vals[2].add(item.getLineAmount());
            }
        }
        return map.entrySet().stream()
                .map(e -> new ProductSalesChartPoint(e.getKey(), scale(e.getValue()[0]), scale(e.getValue()[1]), scale(e.getValue()[2])))
                .sorted((a, b) -> b.totalRevenue().compareTo(a.totalRevenue()))
                .toList();
    }

    private BigDecimal scale(BigDecimal val) {
        return val == null ? BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP) : val.setScale(2, RoundingMode.HALF_UP);
    }
}
