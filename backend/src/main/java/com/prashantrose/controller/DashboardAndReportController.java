package com.prashantrose.controller;

import com.prashantrose.dto.BusinessDtos.*;
import com.prashantrose.service.ExportService;
import com.prashantrose.service.ReportService;
import com.prashantrose.service.SettingsService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping("/api")
public class DashboardAndReportController {

    private final ReportService reportService;
    private final ExportService exportService;
    private final SettingsService settingsService;

    public DashboardAndReportController(
            ReportService reportService,
            ExportService exportService,
            SettingsService settingsService) {
        this.reportService = reportService;
        this.exportService = exportService;
        this.settingsService = settingsService;
    }

    @GetMapping("/dashboard")
    public ResponseEntity<DashboardResponse> getDashboard() {
        return ResponseEntity.ok(reportService.getDashboard());
    }

    @GetMapping("/reports/profit-loss")
    public ResponseEntity<ProfitLossReport> getProfitLoss(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate) {
        return ResponseEntity.ok(reportService.getProfitLoss(fromDate, toDate));
    }

    @GetMapping("/reports/comprehensive")
    public ResponseEntity<ComprehensiveReportDto> getComprehensiveReport(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate) {
        return ResponseEntity.ok(reportService.getComprehensiveReport(fromDate, toDate));
    }

    @GetMapping("/reports/export/pdf")
    public ResponseEntity<byte[]> exportReportPdf(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate) {
        ComprehensiveReportDto report = reportService.getComprehensiveReport(fromDate, toDate);
        byte[] pdf = exportService.generateComprehensiveReportPdf(report, settingsService.getSettings());
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"prashant-rose-report-" + report.fromDate() + "-to-" + report.toDate() + ".pdf\"")
                .contentType(MediaType.APPLICATION_PDF)
                .body(pdf);
    }

    @GetMapping("/reports/export/excel")
    public ResponseEntity<byte[]> exportReportExcel(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate) {
        ComprehensiveReportDto report = reportService.getComprehensiveReport(fromDate, toDate);
        byte[] xlsx = exportService.generateComprehensiveReportExcel(report, settingsService.getSettings());
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"prashant-rose-report-" + report.fromDate() + "-to-" + report.toDate() + ".xlsx\"")
                .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .body(xlsx);
    }
}
