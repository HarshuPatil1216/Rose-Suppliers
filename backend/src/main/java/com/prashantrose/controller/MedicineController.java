package com.prashantrose.controller;

import com.prashantrose.dto.BusinessDtos.*;
import com.prashantrose.service.MedicineService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/medicines")
public class MedicineController {

    private final MedicineService medicineService;

    public MedicineController(MedicineService medicineService) {
        this.medicineService = medicineService;
    }

    @GetMapping
    public ResponseEntity<List<MedicineDto>> listCatalog() {
        return ResponseEntity.ok(medicineService.listMedicines());
    }

    @PostMapping
    public ResponseEntity<MedicineDto> createMedicine(@Valid @RequestBody MedicineRequest req) {
        return ResponseEntity.ok(medicineService.createMedicine(req));
    }

    @PutMapping("/{id}")
    public ResponseEntity<MedicineDto> updateMedicine(@PathVariable Long id, @Valid @RequestBody MedicineRequest req) {
        return ResponseEntity.ok(medicineService.updateMedicine(id, req));
    }

    @GetMapping("/purchases")
    public ResponseEntity<List<MedicinePurchaseDto>> listPurchases(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate) {
        return ResponseEntity.ok(medicineService.listPurchases(fromDate, toDate));
    }

    @PostMapping("/purchases")
    public ResponseEntity<MedicinePurchaseDto> recordPurchase(@Valid @RequestBody MedicinePurchaseRequest req) {
        return ResponseEntity.ok(medicineService.recordPurchase(req));
    }

    @DeleteMapping("/purchases/{id}")
    public ResponseEntity<Void> deletePurchase(@PathVariable Long id) {
        medicineService.deletePurchase(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/usage")
    public ResponseEntity<List<MedicineUsageDto>> listUsage(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate) {
        return ResponseEntity.ok(medicineService.listUsage(fromDate, toDate));
    }

    @PostMapping("/usage")
    public ResponseEntity<MedicineUsageDto> recordUsage(@Valid @RequestBody MedicineUsageRequest req) {
        return ResponseEntity.ok(medicineService.recordUsage(req));
    }

    @DeleteMapping("/usage/{id}")
    public ResponseEntity<Void> deleteUsage(@PathVariable Long id) {
        medicineService.deleteUsage(id);
        return ResponseEntity.noContent().build();
    }
}
