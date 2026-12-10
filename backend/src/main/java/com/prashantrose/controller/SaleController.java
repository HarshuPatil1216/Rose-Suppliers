package com.prashantrose.controller;

import com.prashantrose.dto.BusinessDtos.*;
import com.prashantrose.service.SaleService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/sales")
public class SaleController {

    private final SaleService saleService;

    public SaleController(SaleService saleService) {
        this.saleService = saleService;
    }

    @GetMapping
    public ResponseEntity<List<SaleDto>> list(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam(required = false) Long shopId) {
        return ResponseEntity.ok(saleService.listSales(fromDate, toDate, shopId));
    }

    @GetMapping("/{id}")
    public ResponseEntity<SaleDto> get(@PathVariable Long id) {
        return ResponseEntity.ok(saleService.getSale(id));
    }

    @PostMapping
    public ResponseEntity<SaleDto> create(@Valid @RequestBody SaleRequest req) {
        return ResponseEntity.ok(saleService.createSale(req));
    }

    @PutMapping("/{id}")
    public ResponseEntity<SaleDto> update(@PathVariable Long id, @Valid @RequestBody SaleRequest req) {
        return ResponseEntity.ok(saleService.updateSale(id, req));
    }
}
