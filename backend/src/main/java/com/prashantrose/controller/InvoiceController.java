package com.prashantrose.controller;

import com.prashantrose.dto.BusinessDtos.InvoiceDto;
import com.prashantrose.service.ExportService;
import com.prashantrose.service.InvoiceService;
import com.prashantrose.service.SettingsService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/invoices")
public class InvoiceController {

    private final InvoiceService invoiceService;
    private final ExportService exportService;
    private final SettingsService settingsService;

    public InvoiceController(
            InvoiceService invoiceService,
            ExportService exportService,
            SettingsService settingsService) {
        this.invoiceService = invoiceService;
        this.exportService = exportService;
        this.settingsService = settingsService;
    }

    @GetMapping
    public ResponseEntity<List<InvoiceDto>> list(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Long shopId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam(required = false, defaultValue = "ALL") String status) {
        return ResponseEntity.ok(invoiceService.listInvoices(search, shopId, fromDate, toDate, status));
    }

    @GetMapping("/{id}")
    public ResponseEntity<InvoiceDto> get(@PathVariable Long id) {
        return ResponseEntity.ok(invoiceService.getInvoice(id));
    }

    @GetMapping("/{id}/pdf")
    public ResponseEntity<byte[]> downloadPdf(@PathVariable Long id) {
        InvoiceDto invoice = invoiceService.getInvoice(id);
        byte[] pdf = exportService.generateInvoicePdf(invoice, settingsService.getSettings());
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"invoice-" + invoice.invoiceNumber() + ".pdf\"")
                .contentType(MediaType.APPLICATION_PDF)
                .body(pdf);
    }
}
