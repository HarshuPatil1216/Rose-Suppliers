package com.prashantrose.controller;

import com.prashantrose.dto.BusinessDtos.*;
import com.prashantrose.service.ExportService;
import com.prashantrose.service.SettingsService;
import com.prashantrose.service.ShopService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/shops")
public class ShopController {

    private final ShopService shopService;
    private final ExportService exportService;
    private final SettingsService settingsService;

    public ShopController(
            ShopService shopService,
            ExportService exportService,
            SettingsService settingsService) {
        this.shopService = shopService;
        this.exportService = exportService;
        this.settingsService = settingsService;
    }

    @GetMapping
    public ResponseEntity<List<ShopSummaryDto>> list(
            @RequestParam(required = false) String search,
            @RequestParam(required = false, defaultValue = "ALL") String status) {
        return ResponseEntity.ok(shopService.listShops(search, status));
    }

    @PostMapping
    public ResponseEntity<ShopSummaryDto> create(@Valid @RequestBody ShopRequest req) {
        return ResponseEntity.ok(shopService.createShop(req));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ShopSummaryDto> update(@PathVariable Long id, @Valid @RequestBody ShopRequest req) {
        return ResponseEntity.ok(shopService.updateShop(id, req));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<ShopSummaryDto> toggleStatus(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, String> body) {
        String status = body != null ? body.get("status") : null;
        return ResponseEntity.ok(shopService.toggleShopStatus(id, status));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ShopProfileDto> getProfile(@PathVariable Long id) {
        return ResponseEntity.ok(shopService.getShopProfile(id));
    }

    @GetMapping("/{id}/rates")
    public ResponseEntity<List<ShopRateDto>> getRates(@PathVariable Long id) {
        return ResponseEntity.ok(shopService.getShopRates(id));
    }

    @PutMapping("/{id}/rates")
    public ResponseEntity<ShopRateDto> upsertRate(
            @PathVariable Long id,
            @Valid @RequestBody UpdateShopRateRequest req) {
        return ResponseEntity.ok(shopService.upsertShopRate(id, req));
    }

    @GetMapping("/{id}/ledger")
    public ResponseEntity<ShopLedgerResponse> getLedger(
            @PathVariable Long id,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate) {
        return ResponseEntity.ok(shopService.getShopLedger(id, fromDate, toDate));
    }

    @PostMapping("/{id}/ledger/adjustments")
    public ResponseEntity<LedgerEntryDto> addAdjustment(
            @PathVariable Long id,
            @Valid @RequestBody LedgerAdjustmentRequest req) {
        return ResponseEntity.ok(shopService.addLedgerAdjustment(id, req));
    }

    @GetMapping("/{id}/ledger/pdf")
    public ResponseEntity<byte[]> downloadLedgerPdf(
            @PathVariable Long id,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate) {
        ShopLedgerResponse ledger = shopService.getShopLedger(id, fromDate, toDate);
        byte[] pdf = exportService.generateShopLedgerPdf(ledger, settingsService.getSettings());
        String filename = "ledger-" + ledger.shop().shopName().replaceAll("[^a-zA-Z0-9]+", "-").toLowerCase() + ".pdf";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.APPLICATION_PDF)
                .body(pdf);
    }
}
