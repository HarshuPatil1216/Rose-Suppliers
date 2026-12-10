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
import java.util.*;

@Service
public class ShopService {

    private final ShopRepository shopRepository;
    private final SaleRepository saleRepository;
    private final InvoiceRepository invoiceRepository;
    private final PaymentRepository paymentRepository;
    private final ShopLedgerRepository ledgerRepository;
    private final ProductRepository productRepository;
    private final ShopProductRateRepository shopRateRepository;
    private final LedgerService ledgerService;
    private final AuditService auditService;

    public ShopService(
            ShopRepository shopRepository,
            SaleRepository saleRepository,
            InvoiceRepository invoiceRepository,
            PaymentRepository paymentRepository,
            ShopLedgerRepository ledgerRepository,
            ProductRepository productRepository,
            ShopProductRateRepository shopRateRepository,
            LedgerService ledgerService,
            AuditService auditService) {
        this.shopRepository = shopRepository;
        this.saleRepository = saleRepository;
        this.invoiceRepository = invoiceRepository;
        this.paymentRepository = paymentRepository;
        this.ledgerRepository = ledgerRepository;
        this.productRepository = productRepository;
        this.shopRateRepository = shopRateRepository;
        this.ledgerService = ledgerService;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public List<ShopSummaryDto> listShops(String search, String status) {
        List<Shop> shops;
        if (status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)) {
            shops = shopRepository.findByStatusOrderByShopNameAsc(status.trim().toUpperCase());
        } else {
            shops = shopRepository.findAllByOrderByShopNameAsc();
        }

        String q = search == null ? "" : search.trim().toLowerCase();
        return shops.stream()
                .filter(s -> q.isEmpty()
                        || s.getShopName().toLowerCase().contains(q)
                        || s.getOwnerName().toLowerCase().contains(q)
                        || s.getMobileNumber().toLowerCase().contains(q)
                        || (s.getAddress() != null && s.getAddress().toLowerCase().contains(q)))
                .map(this::buildShopSummary)
                .toList();
    }

    @Transactional
    public ShopSummaryDto createShop(ShopRequest req) {
        Shop shop = new Shop();
        shop.setShopName(req.shopName().trim());
        shop.setOwnerName(req.ownerName().trim());
        shop.setMobileNumber(req.mobileNumber().trim());
        shop.setAddress(req.address() != null ? req.address().trim() : "");
        shop.setRegistrationDate(req.registrationDate() != null ? req.registrationDate() : LocalDate.now());
        shop.setStatus("ACTIVE");
        shop.setNotes(req.notes() != null ? req.notes().trim() : "");
        Shop saved = shopRepository.save(shop);

        auditService.record("SHOP_CREATED", "SHOP", String.valueOf(saved.getId()),
                "Registered new shop: " + saved.getShopName());
        return buildShopSummary(saved);
    }

    @Transactional
    public ShopSummaryDto updateShop(Long id, ShopRequest req) {
        Shop shop = getShopEntity(id);
        shop.setShopName(req.shopName().trim());
        shop.setOwnerName(req.ownerName().trim());
        shop.setMobileNumber(req.mobileNumber().trim());
        shop.setAddress(req.address() != null ? req.address().trim() : "");
        if (req.registrationDate() != null) {
            shop.setRegistrationDate(req.registrationDate());
        }
        shop.setNotes(req.notes() != null ? req.notes().trim() : "");
        Shop saved = shopRepository.save(shop);

        auditService.record("SHOP_UPDATED", "SHOP", String.valueOf(saved.getId()),
                "Updated shop details: " + saved.getShopName());
        return buildShopSummary(saved);
    }

    @Transactional
    public ShopSummaryDto toggleShopStatus(Long id, String targetStatus) {
        Shop shop = getShopEntity(id);
        String status = targetStatus != null ? targetStatus.trim().toUpperCase()
                : ("ACTIVE".equals(shop.getStatus()) ? "INACTIVE" : "ACTIVE");
        if (!"ACTIVE".equals(status) && !"INACTIVE".equals(status)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_STATUS",
                    "Shop status must be ACTIVE or INACTIVE.");
        }
        shop.setStatus(status);
        Shop saved = shopRepository.save(shop);
        auditService.record("SHOP_STATUS_CHANGED", "SHOP", String.valueOf(saved.getId()),
                "Changed status of shop " + saved.getShopName() + " to " + status);
        return buildShopSummary(saved);
    }

    @Transactional(readOnly = true)
    public ShopProfileDto getShopProfile(Long id) {
        Shop shop = getShopEntity(id);
        ShopSummaryDto summary = buildShopSummary(shop);
        List<ShopRateDto> rates = getShopRates(id);
        List<LedgerEntryDto> ledger = ledgerRepository.findByShopIdOrderByEntryDateAscEntryTimeAscIdAsc(id)
                .stream().map(ledgerService::toDto).toList();
        List<InvoiceDto> invoices = invoiceRepository.findByDeletedFalseAndShopIdOrderByInvoiceDateDescInvoiceTimeDescIdDesc(id)
                .stream().map(InvoiceMapper::toDto).toList();
        List<PaymentDto> payments = paymentRepository.findByDeletedFalseAndShopIdOrderByPaymentDateDescPaymentTimeDescIdDesc(id)
                .stream().map(PaymentMapper::toDto).toList();

        return new ShopProfileDto(summary, rates, ledger, invoices, payments);
    }

    @Transactional(readOnly = true)
    public List<ShopRateDto> getShopRates(Long shopId) {
        getShopEntity(shopId);
        List<Product> products = productRepository.findByActiveTrueOrderByNameAsc();
        List<ShopProductRate> customRates = shopRateRepository.findByShopId(shopId);
        Map<String, BigDecimal> customMap = new HashMap<>();
        for (ShopProductRate r : customRates) {
            customMap.put(r.getProduct().getId() + ":" + r.getUnit(), r.getCustomRate());
        }

        List<ShopRateDto> result = new ArrayList<>();
        for (Product p : products) {
            for (String unit : List.of("BUNDLES", "FLOWERS")) {
                String key = p.getId() + ":" + unit;
                boolean hasCustom = customMap.containsKey(key);
                BigDecimal rate = hasCustom ? customMap.get(key)
                        : (unit.equals(p.getDefaultUnit()) ? p.getDefaultRate() : BigDecimal.ZERO.setScale(2));
                if (hasCustom || unit.equals(p.getDefaultUnit())) {
                    result.add(new ShopRateDto(p.getId(), p.getName(), unit, rate, hasCustom));
                }
            }
        }
        return result;
    }

    @Transactional
    public ShopRateDto upsertShopRate(Long shopId, UpdateShopRateRequest req) {
        Shop shop = getShopEntity(shopId);
        Product product = productRepository.findById(req.productId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PRODUCT_NOT_FOUND", "Product not found."));
        String unit = ProductService.normalizeUnit(req.unit());
        BigDecimal rate = req.customRate().setScale(2, RoundingMode.HALF_UP);

        ShopProductRate spr = shopRateRepository.findByShopIdAndProductIdAndUnit(shopId, product.getId(), unit)
                .orElseGet(() -> {
                    ShopProductRate created = new ShopProductRate();
                    created.setShop(shop);
                    created.setProduct(product);
                    created.setUnit(unit);
                    return created;
                });
        spr.setCustomRate(rate);
        shopRateRepository.save(spr);

        auditService.record("SHOP_RATE_UPDATED", "SHOP", String.valueOf(shopId),
                "Set custom rate ₹" + rate + " per " + unit + " for " + product.getName() + " at " + shop.getShopName());
        return new ShopRateDto(product.getId(), product.getName(), unit, rate, true);
    }

    @Transactional(readOnly = true)
    public ShopLedgerResponse getShopLedger(Long shopId, LocalDate fromDate, LocalDate toDate) {
        Shop shop = getShopEntity(shopId);
        ShopSummaryDto summary = buildShopSummary(shop);
        List<ShopLedger> allEntries = ledgerRepository.findByShopIdOrderByEntryDateAscEntryTimeAscIdAsc(shopId);

        BigDecimal openingBalance = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        BigDecimal totalSales = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        BigDecimal totalPayments = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        BigDecimal totalAdjustments = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        List<LedgerEntryDto> filtered = new ArrayList<>();

        for (ShopLedger e : allEntries) {
            if (fromDate != null && e.getEntryDate().isBefore(fromDate)) {
                openingBalance = e.getRunningBalance();
                continue;
            }
            if (toDate != null && e.getEntryDate().isAfter(toDate)) {
                continue;
            }
            if ("SALE".equals(e.getEntryType())) {
                totalSales = totalSales.add(e.getDebitAmount());
            } else if ("PAYMENT".equals(e.getEntryType())) {
                totalPayments = totalPayments.add(e.getCreditAmount());
            } else {
                totalAdjustments = totalAdjustments.add(e.getDebitAmount()).subtract(e.getCreditAmount());
            }
            filtered.add(ledgerService.toDto(e));
        }

        BigDecimal closingBalance = filtered.isEmpty()
                ? openingBalance
                : filtered.get(filtered.size() - 1).runningBalance();

        return new ShopLedgerResponse(
                summary,
                fromDate,
                toDate,
                openingBalance,
                totalSales,
                totalPayments,
                totalAdjustments,
                closingBalance,
                filtered
        );
    }

    @Transactional
    public LedgerEntryDto addLedgerAdjustment(Long shopId, LedgerAdjustmentRequest req) {
        Shop shop = getShopEntity(shopId);
        String type = req.adjustmentType().trim().toUpperCase();
        if (!"DEBIT".equals(type) && !"CREDIT".equals(type)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ADJUSTMENT",
                    "Adjustment type must be DEBIT (adds to balance) or CREDIT (reduces balance).");
        }
        BigDecimal amount = req.amount().setScale(2, RoundingMode.HALF_UP);
        BigDecimal debit = "DEBIT".equals(type) ? amount : BigDecimal.ZERO.setScale(2);
        BigDecimal credit = "CREDIT".equals(type) ? amount : BigDecimal.ZERO.setScale(2);

        LocalDate date = req.entryDate() != null ? req.entryDate() : LocalDate.now();
        String ref = "ADJ-" + System.currentTimeMillis();
        ledgerService.appendEntry(shop, date, LocalTime.now(), "ADJUSTMENT", null, ref,
                req.description().trim(), debit, credit);

        auditService.record("LEDGER_ADJUSTMENT", "SHOP_LEDGER", String.valueOf(shopId),
                type + " adjustment of ₹" + amount + " for " + shop.getShopName() + ": " + req.description().trim());

        List<ShopLedger> entries = ledgerRepository.findByShopIdOrderByEntryDateAscEntryTimeAscIdAsc(shopId);
        return ledgerService.toDto(entries.get(entries.size() - 1));
    }

    public Shop getShopEntity(Long id) {
        return shopRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SHOP_NOT_FOUND", "Shop not found."));
    }

    public ShopSummaryDto buildShopSummary(Shop shop) {
        List<Sale> sales = saleRepository.findByDeletedFalseAndShopIdOrderBySaleDateDescSaleTimeDescIdDesc(shop.getId());
        List<Payment> payments = paymentRepository.findByDeletedFalseAndShopIdOrderByPaymentDateDescPaymentTimeDescIdDesc(shop.getId());

        BigDecimal totalFlowers = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        BigDecimal totalBundles = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        BigDecimal totalSales = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

        for (Sale s : sales) {
            totalSales = totalSales.add(s.getFinalAmount());
            for (SaleItem item : s.getItems()) {
                if ("FLOWERS".equalsIgnoreCase(item.getUnit())) {
                    totalFlowers = totalFlowers.add(item.getQuantity());
                } else {
                    totalBundles = totalBundles.add(item.getQuantity());
                }
            }
        }

        BigDecimal totalPaid = payments.stream()
                .map(Payment::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        BigDecimal outstanding = ledgerService.getCurrentOutstanding(shop.getId());

        return new ShopSummaryDto(
                shop.getId(),
                shop.getShopName(),
                shop.getOwnerName(),
                shop.getMobileNumber(),
                shop.getAddress(),
                shop.getRegistrationDate(),
                shop.getStatus(),
                shop.getNotes(),
                totalFlowers,
                totalBundles,
                totalSales.setScale(2, RoundingMode.HALF_UP),
                totalPaid,
                outstanding
        );
    }
}
