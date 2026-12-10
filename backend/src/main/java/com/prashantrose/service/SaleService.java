package com.prashantrose.service;

import com.prashantrose.dto.BusinessDtos.*;
import com.prashantrose.entity.*;
import com.prashantrose.exception.ApiException;
import com.prashantrose.repository.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Set;

@Service
public class SaleService {

    private static final Set<String> VALID_PAYMENT_METHODS = Set.of("CASH", "UPI", "BANK_TRANSFER", "OTHER");

    private final SaleRepository saleRepository;
    private final InvoiceRepository invoiceRepository;
    private final PaymentRepository paymentRepository;
    private final ShopRepository shopRepository;
    private final ProductRepository productRepository;
    private final ShopProductRateRepository shopRateRepository;
    private final SettingsService settingsService;
    private final LedgerService ledgerService;
    private final AuditService auditService;

    public SaleService(
            SaleRepository saleRepository,
            InvoiceRepository invoiceRepository,
            PaymentRepository paymentRepository,
            ShopRepository shopRepository,
            ProductRepository productRepository,
            ShopProductRateRepository shopRateRepository,
            SettingsService settingsService,
            LedgerService ledgerService,
            AuditService auditService) {
        this.saleRepository = saleRepository;
        this.invoiceRepository = invoiceRepository;
        this.paymentRepository = paymentRepository;
        this.shopRepository = shopRepository;
        this.productRepository = productRepository;
        this.shopRateRepository = shopRateRepository;
        this.settingsService = settingsService;
        this.ledgerService = ledgerService;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public List<SaleDto> listSales(LocalDate fromDate, LocalDate toDate, Long shopId) {
        List<Sale> sales;
        if (shopId != null) {
            sales = saleRepository.findByDeletedFalseAndShopIdOrderBySaleDateDescSaleTimeDescIdDesc(shopId);
        } else if (fromDate != null && toDate != null) {
            sales = saleRepository.findByDeletedFalseAndSaleDateBetweenOrderBySaleDateDescSaleTimeDescIdDesc(fromDate, toDate);
        } else {
            sales = saleRepository.findByDeletedFalseOrderBySaleDateDescSaleTimeDescIdDesc();
        }
        return sales.stream()
                .filter(s -> fromDate == null || !s.getSaleDate().isBefore(fromDate))
                .filter(s -> toDate == null || !s.getSaleDate().isAfter(toDate))
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public SaleDto getSale(Long id) {
        Sale sale = saleRepository.findByIdAndDeletedFalse(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SALE_NOT_FOUND", "Sale entry not found."));
        return toDto(sale);
    }

    @Transactional
    public SaleDto createSale(SaleRequest req) {
        if (req.idempotencyKey() != null && !req.idempotencyKey().isBlank()) {
            var existing = saleRepository.findByIdempotencyKey(req.idempotencyKey().trim());
            if (existing.isPresent()) {
                return toDto(existing.get());
            }
        }

        Shop shop = shopRepository.findById(req.shopId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SHOP_NOT_FOUND", "Selected shop not found."));
        if (!"ACTIVE".equals(shop.getStatus())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "SHOP_INACTIVE",
                    "Cannot create a sale for an inactive shop. Reactivate the shop first.");
        }

        LocalDate saleDate = req.saleDate() != null ? req.saleDate() : LocalDate.now();
        LocalTime saleTime = req.saleTime() != null ? req.saleTime() : LocalTime.now().withNano(0);

        Sale sale = new Sale();
        sale.setShop(shop);
        sale.setSaleDate(saleDate);
        sale.setSaleTime(saleTime);
        sale.setTransactionId(generateTransactionId(saleDate));
        if (req.idempotencyKey() != null && !req.idempotencyKey().isBlank()) {
            sale.setIdempotencyKey(req.idempotencyKey().trim());
        }

        applyItemsAndTotals(sale, shop, req);

        BigDecimal previousOutstanding = ledgerService.getCurrentOutstanding(shop.getId());
        Sale savedSale = saleRepository.save(sale);

        // Generate Invoice
        Invoice invoice = new Invoice();
        invoice.setInvoiceNumber(generateInvoiceNumber(saleDate));
        invoice.setSale(savedSale);
        invoice.setShop(shop);
        invoice.setInvoiceDate(saleDate);
        invoice.setInvoiceTime(saleTime);
        invoice.setSubtotal(savedSale.getSubtotal());
        invoice.setDiscount(savedSale.getDiscount());
        invoice.setGrandTotal(savedSale.getFinalAmount());
        invoice.setAmountPaid(savedSale.getPaymentReceived());
        invoice.setPreviousOutstanding(previousOutstanding);
        invoice.setRemainingBalance(savedSale.getRemainingBalance());
        invoice.setClosingOutstanding(previousOutstanding.add(savedSale.getFinalAmount())
                .subtract(savedSale.getPaymentReceived()).setScale(2, RoundingMode.HALF_UP));
        invoice.setPaymentStatus(resolvePaymentStatus(savedSale.getFinalAmount(), savedSale.getPaymentReceived()));
        Invoice savedInvoice = invoiceRepository.save(invoice);

        // Ledger entry for Sale
        ledgerService.appendEntry(
                shop,
                saleDate,
                saleTime,
                "SALE",
                savedSale.getId(),
                savedInvoice.getInvoiceNumber(),
                "Rose Supply Sale (" + savedSale.getTransactionId() + ")",
                savedSale.getFinalAmount(),
                BigDecimal.ZERO
        );

        // Initial Payment if received
        if (savedSale.getPaymentReceived().compareTo(BigDecimal.ZERO) > 0) {
            Payment payment = new Payment();
            payment.setPaymentReference(generatePaymentRef(saleDate));
            payment.setShop(shop);
            payment.setSale(savedSale);
            payment.setInvoice(savedInvoice);
            payment.setPaymentDate(saleDate);
            payment.setPaymentTime(saleTime);
            payment.setAmount(savedSale.getPaymentReceived());
            payment.setPaymentMethod(savedSale.getPaymentMethod());
            payment.setNotes("Payment received at billing for " + savedInvoice.getInvoiceNumber());
            Payment savedPayment = paymentRepository.save(payment);

            ledgerService.appendEntry(
                    shop,
                    saleDate,
                    saleTime,
                    "PAYMENT",
                    savedPayment.getId(),
                    savedPayment.getPaymentReference(),
                    "Payment received (" + savedPayment.getPaymentMethod() + ") for " + savedInvoice.getInvoiceNumber(),
                    BigDecimal.ZERO,
                    savedPayment.getAmount()
            );
        }

        auditService.record("SALE_CREATED", "SALE", String.valueOf(savedSale.getId()),
                "Created sale " + savedSale.getTransactionId() + " / Invoice " + savedInvoice.getInvoiceNumber()
                        + " for " + shop.getShopName() + " (Total ₹" + savedSale.getFinalAmount() + ")");

        return toDto(savedSale);
    }

    @Transactional
    public SaleDto updateSale(Long id, SaleRequest req) {
        Sale sale = saleRepository.findByIdAndDeletedFalse(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SALE_NOT_FOUND", "Sale entry not found."));

        Shop oldShop = sale.getShop();
        Shop newShop = shopRepository.findById(req.shopId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SHOP_NOT_FOUND", "Selected shop not found."));

        // Remove previous ledger entries for this sale and its initial payment
        ledgerService.deleteByReference(oldShop.getId(), "SALE", sale.getId());
        var existingInitialPayment = paymentRepository.findBySaleIdAndDeletedFalse(sale.getId());
        if (existingInitialPayment.isPresent()) {
            ledgerService.deleteByReference(oldShop.getId(), "PAYMENT", existingInitialPayment.get().getId());
        }

        LocalDate saleDate = req.saleDate() != null ? req.saleDate() : sale.getSaleDate();
        LocalTime saleTime = req.saleTime() != null ? req.saleTime() : sale.getSaleTime();

        sale.setShop(newShop);
        sale.setSaleDate(saleDate);
        sale.setSaleTime(saleTime);
        sale.getItems().clear();
        applyItemsAndTotals(sale, newShop, req);

        Sale savedSale = saleRepository.save(sale);

        // Update linked invoice
        Invoice invoice = invoiceRepository.findBySaleIdAndDeletedFalse(savedSale.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "INVOICE_NOT_FOUND", "Linked invoice not found."));
        invoice.setShop(newShop);
        invoice.setInvoiceDate(saleDate);
        invoice.setInvoiceTime(saleTime);
        invoice.setSubtotal(savedSale.getSubtotal());
        invoice.setDiscount(savedSale.getDiscount());
        invoice.setGrandTotal(savedSale.getFinalAmount());

        // Account for any separate payments recorded later against this invoice
        List<Payment> allInvoicePayments = paymentRepository.findByDeletedFalseAndInvoiceId(invoice.getId());
        BigDecimal subsequentPaid = allInvoicePayments.stream()
                .filter(p -> p.getSale() == null || !p.getSale().getId().equals(savedSale.getId()))
                .map(Payment::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal totalPaidOnInvoice = savedSale.getPaymentReceived().add(subsequentPaid).setScale(2, RoundingMode.HALF_UP);
        BigDecimal remaining = savedSale.getFinalAmount().subtract(totalPaidOnInvoice).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);

        invoice.setAmountPaid(totalPaidOnInvoice);
        invoice.setRemainingBalance(remaining);
        invoice.setPaymentStatus(resolvePaymentStatus(savedSale.getFinalAmount(), totalPaidOnInvoice));
        invoiceRepository.save(invoice);

        // Re-append SALE ledger entry
        ledgerService.appendEntry(
                newShop,
                saleDate,
                saleTime,
                "SALE",
                savedSale.getId(),
                invoice.getInvoiceNumber(),
                "Rose Supply Sale (" + savedSale.getTransactionId() + ")",
                savedSale.getFinalAmount(),
                BigDecimal.ZERO
        );

        // Update or remove/create initial payment
        if (savedSale.getPaymentReceived().compareTo(BigDecimal.ZERO) > 0) {
            Payment payment = existingInitialPayment.orElseGet(() -> {
                Payment p = new Payment();
                p.setPaymentReference(generatePaymentRef(saleDate));
                p.setSale(savedSale);
                p.setInvoice(invoice);
                return p;
            });
            payment.setShop(newShop);
            payment.setPaymentDate(saleDate);
            payment.setPaymentTime(saleTime);
            payment.setAmount(savedSale.getPaymentReceived());
            payment.setPaymentMethod(savedSale.getPaymentMethod());
            payment.setNotes("Payment received at billing for " + invoice.getInvoiceNumber());
            Payment savedPayment = paymentRepository.save(payment);

            ledgerService.appendEntry(
                    newShop,
                    saleDate,
                    saleTime,
                    "PAYMENT",
                    savedPayment.getId(),
                    savedPayment.getPaymentReference(),
                    "Payment received (" + savedPayment.getPaymentMethod() + ") for " + invoice.getInvoiceNumber(),
                    BigDecimal.ZERO,
                    savedPayment.getAmount()
            );
        } else if (existingInitialPayment.isPresent()) {
            Payment p = existingInitialPayment.get();
            p.setDeleted(true);
            paymentRepository.save(p);
        }

        if (!oldShop.getId().equals(newShop.getId())) {
            ledgerService.recalculateShopLedger(oldShop.getId());
        }
        ledgerService.recalculateShopLedger(newShop.getId());

        BigDecimal closing = ledgerService.getCurrentOutstanding(newShop.getId());
        invoice.setClosingOutstanding(closing);
        invoiceRepository.save(invoice);

        auditService.record("SALE_UPDATED", "SALE", String.valueOf(savedSale.getId()),
                "Edited sale " + savedSale.getTransactionId() + " / Invoice " + invoice.getInvoiceNumber()
                        + " (Updated Total ₹" + savedSale.getFinalAmount() + ")");

        return toDto(savedSale);
    }

    private void applyItemsAndTotals(Sale sale, Shop shop, SaleRequest req) {
        BigDecimal subtotal = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

        for (SaleItemRequest itemReq : req.items()) {
            String unit = ProductService.normalizeUnit(itemReq.unit());
            BigDecimal qty = itemReq.quantity().setScale(2, RoundingMode.HALF_UP);
            BigDecimal rate = itemReq.ratePerUnit().setScale(2, RoundingMode.HALF_UP);
            BigDecimal lineAmount = qty.multiply(rate).setScale(2, RoundingMode.HALF_UP);

            SaleItem item = new SaleItem();
            item.setSale(sale);
            Product product = null;
            if (itemReq.productId() != null) {
                product = productRepository.findById(itemReq.productId()).orElse(null);
            }
            item.setProduct(product);
            item.setProductName(itemReq.productName().trim());
            item.setQuantity(qty);
            item.setUnit(unit);
            item.setRatePerUnit(rate);
            item.setLineAmount(lineAmount);
            sale.getItems().add(item);

            subtotal = subtotal.add(lineAmount);

            if (product != null) {
                saveShopCustomRate(shop, product, unit, rate);
            }
        }

        BigDecimal discount = req.discount() != null ? req.discount().setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO.setScale(2);
        if (discount.compareTo(subtotal) > 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DISCOUNT",
                    "Discount cannot exceed the subtotal amount.");
        }

        BigDecimal finalAmount = subtotal.subtract(discount).setScale(2, RoundingMode.HALF_UP);
        BigDecimal paymentReceived = req.paymentReceived() != null
                ? req.paymentReceived().setScale(2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO.setScale(2);

        if (paymentReceived.compareTo(finalAmount) > 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PAYMENT",
                    "Payment received at billing cannot exceed the final bill amount. Record excess payments separately in Payments.");
        }

        String paymentMethod = null;
        if (paymentReceived.compareTo(BigDecimal.ZERO) > 0) {
            paymentMethod = normalizePaymentMethod(req.paymentMethod());
        } else if (req.paymentMethod() != null && !req.paymentMethod().isBlank()) {
            paymentMethod = normalizePaymentMethod(req.paymentMethod());
        }

        sale.setSubtotal(subtotal);
        sale.setDiscount(discount);
        sale.setFinalAmount(finalAmount);
        sale.setPaymentReceived(paymentReceived);
        sale.setPaymentMethod(paymentMethod);
        sale.setRemainingBalance(finalAmount.subtract(paymentReceived).setScale(2, RoundingMode.HALF_UP));
        sale.setNotes(req.notes() != null ? req.notes().trim() : "");
    }

    private void saveShopCustomRate(Shop shop, Product product, String unit, BigDecimal rate) {
        ShopProductRate spr = shopRateRepository.findByShopIdAndProductIdAndUnit(shop.getId(), product.getId(), unit)
                .orElseGet(() -> {
                    ShopProductRate r = new ShopProductRate();
                    r.setShop(shop);
                    r.setProduct(product);
                    r.setUnit(unit);
                    return r;
                });
        spr.setCustomRate(rate);
        shopRateRepository.save(spr);
    }

    public static String normalizePaymentMethod(String method) {
        String m = method == null ? "" : method.trim().toUpperCase().replace(" ", "_");
        if (!VALID_PAYMENT_METHODS.contains(m)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PAYMENT_METHOD",
                    "Payment method must be CASH, UPI, BANK_TRANSFER, or OTHER.");
        }
        return m;
    }

    public static String resolvePaymentStatus(BigDecimal total, BigDecimal paid) {
        if (paid.compareTo(total) >= 0) {
            return "PAID";
        }
        if (paid.compareTo(BigDecimal.ZERO) > 0) {
            return "PARTIAL";
        }
        return "PENDING";
    }

    private String generateTransactionId(LocalDate date) {
        long seq = saleRepository.countBySaleDate(date) + 1;
        String datePart = date.format(DateTimeFormatter.BASIC_ISO_DATE);
        return String.format("TXN-%s-%04d-%d", datePart, seq, System.nanoTime() % 1000);
    }

    private String generateInvoiceNumber(LocalDate date) {
        BusinessSettings settings = settingsService.getOrCreateEntity();
        String prefix = settings.getInvoicePrefix() != null && !settings.getInvoicePrefix().isBlank()
                ? settings.getInvoicePrefix().trim().toUpperCase()
                : "PRS";
        long count = invoiceRepository.count() + 1;
        return String.format("%s-%d-%04d", prefix, date.getYear(), count);
    }

    private String generatePaymentRef(LocalDate date) {
        long seq = paymentRepository.count() + 1;
        return String.format("PAY-%s-%04d-%d", date.format(DateTimeFormatter.BASIC_ISO_DATE), seq, System.nanoTime() % 1000);
    }

    private SaleDto toDto(Sale s) {
        Invoice inv = invoiceRepository.findBySaleIdAndDeletedFalse(s.getId()).orElse(null);
        List<SaleItemDto> itemDtos = s.getItems().stream().map(InvoiceMapper::toItemDto).toList();
        return new SaleDto(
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
                inv != null ? inv.getId() : null,
                inv != null ? inv.getInvoiceNumber() : null,
                inv != null ? inv.getPaymentStatus() : resolvePaymentStatus(s.getFinalAmount(), s.getPaymentReceived()),
                itemDtos
        );
    }
}
