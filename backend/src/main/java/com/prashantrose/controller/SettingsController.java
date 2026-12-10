package com.prashantrose.controller;

import com.prashantrose.dto.BusinessDtos.*;
import com.prashantrose.repository.*;
import com.prashantrose.service.AuditService;
import com.prashantrose.service.SettingsService;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class SettingsController {

    private final SettingsService settingsService;
    private final AuditService auditService;
    private final ShopRepository shopRepository;
    private final ProductRepository productRepository;
    private final SaleRepository saleRepository;
    private final InvoiceRepository invoiceRepository;
    private final PaymentRepository paymentRepository;
    private final MedicineRepository medicineRepository;
    private final MedicinePurchaseRepository purchaseRepository;
    private final MedicineUsageRepository usageRepository;
    private final ExpenseRepository expenseRepository;

    public SettingsController(
            SettingsService settingsService,
            AuditService auditService,
            ShopRepository shopRepository,
            ProductRepository productRepository,
            SaleRepository saleRepository,
            InvoiceRepository invoiceRepository,
            PaymentRepository paymentRepository,
            MedicineRepository medicineRepository,
            MedicinePurchaseRepository purchaseRepository,
            MedicineUsageRepository usageRepository,
            ExpenseRepository expenseRepository) {
        this.settingsService = settingsService;
        this.auditService = auditService;
        this.shopRepository = shopRepository;
        this.productRepository = productRepository;
        this.saleRepository = saleRepository;
        this.invoiceRepository = invoiceRepository;
        this.paymentRepository = paymentRepository;
        this.medicineRepository = medicineRepository;
        this.purchaseRepository = purchaseRepository;
        this.usageRepository = usageRepository;
        this.expenseRepository = expenseRepository;
    }

    @GetMapping("/settings")
    public ResponseEntity<SettingsDto> getSettings() {
        return ResponseEntity.ok(settingsService.getSettings());
    }

    @PutMapping("/settings")
    public ResponseEntity<SettingsDto> updateSettings(@Valid @RequestBody UpdateSettingsRequest req) {
        return ResponseEntity.ok(settingsService.updateSettings(req));
    }

    @GetMapping("/audit-logs")
    public ResponseEntity<List<AuditLogDto>> getAuditLogs() {
        return ResponseEntity.ok(settingsService.getAuditLogs());
    }

    @GetMapping("/backup/export")
    public ResponseEntity<Map<String, Object>> exportDatabaseSnapshot() {
        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("exportedAt", Instant.now().toString());
        snapshot.put("application", "PRASHANT ROSE SUPPLIERS");
        snapshot.put("settings", settingsService.getSettings());
        snapshot.put("counts", Map.of(
                "shops", shopRepository.count(),
                "products", productRepository.count(),
                "sales", saleRepository.count(),
                "invoices", invoiceRepository.count(),
                "payments", paymentRepository.count(),
                "medicines", medicineRepository.count(),
                "medicinePurchases", purchaseRepository.count(),
                "medicineUsage", usageRepository.count(),
                "expenses", expenseRepository.count()
        ));
        snapshot.put("shops", shopRepository.findAllByOrderByShopNameAsc());
        snapshot.put("products", productRepository.findAllByOrderByNameAsc());
        snapshot.put("expenses", expenseRepository.findByDeletedFalseOrderByExpenseDateDescIdDesc());
        snapshot.put("medicines", medicineRepository.findAllByOrderByNameAsc());

        auditService.record("BACKUP_EXPORTED", "BACKUP", null, "Downloaded business database backup snapshot.");

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"prashant-rose-backup-" + LocalDate.now() + ".json\"")
                .contentType(MediaType.APPLICATION_JSON)
                .body(snapshot);
    }
}
