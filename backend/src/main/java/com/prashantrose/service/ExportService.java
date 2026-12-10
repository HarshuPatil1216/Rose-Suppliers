package com.prashantrose.service;

import com.lowagie.text.*;
import com.lowagie.text.Font;
import com.lowagie.text.pdf.*;
import com.prashantrose.dto.BusinessDtos.*;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

@Service
public class ExportService {

    private static final Color ROSE_PRIMARY = new Color(185, 28, 60);
    private static final Color ROSE_LIGHT = new Color(255, 241, 242);
    private static final Color BORDER_GRAY = new Color(229, 231, 235);
    private static final Color TEXT_DARK = new Color(31, 41, 55);
    private static final Color TEXT_MUTED = new Color(107, 114, 128);

    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.ENGLISH);
    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("hh:mm a", Locale.ENGLISH);

    public byte[] generateInvoicePdf(InvoiceDto inv, SettingsDto settings) {
        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Document doc = new Document(PageSize.A4, 36, 36, 36, 36);
            PdfWriter.getInstance(doc, out);
            doc.open();

            Font brandFont = new Font(Font.HELVETICA, 18, Font.BOLD, ROSE_PRIMARY);
            Font titleFont = new Font(Font.HELVETICA, 13, Font.BOLD, TEXT_DARK);
            Font boldFont = new Font(Font.HELVETICA, 9.5f, Font.BOLD, TEXT_DARK);
            Font regularFont = new Font(Font.HELVETICA, 9.5f, Font.NORMAL, TEXT_DARK);
            Font mutedFont = new Font(Font.HELVETICA, 8.5f, Font.NORMAL, TEXT_MUTED);
            Font whiteBold = new Font(Font.HELVETICA, 9.5f, Font.BOLD, Color.WHITE);

            // Header Table
            PdfPTable header = new PdfPTable(2);
            header.setWidthPercentage(100);
            header.setWidths(new float[]{60, 40});

            PdfPCell leftHeader = new PdfPCell();
            leftHeader.setBorder(Rectangle.NO_BORDER);
            leftHeader.addElement(new Paragraph(settings.businessName(), brandFont));
            leftHeader.addElement(new Paragraph("Owner: " + settings.ownerName(), boldFont));
            if (settings.businessAddress() != null && !settings.businessAddress().isBlank()) {
                leftHeader.addElement(new Paragraph(settings.businessAddress(), mutedFont));
            }
            if (settings.contactNumber() != null && !settings.contactNumber().isBlank()) {
                leftHeader.addElement(new Paragraph("Contact: " + settings.contactNumber(), mutedFont));
            }

            PdfPCell rightHeader = new PdfPCell();
            rightHeader.setBorder(Rectangle.NO_BORDER);
            rightHeader.setHorizontalAlignment(Element.ALIGN_RIGHT);
            Paragraph invTitle = new Paragraph("TAX / SUPPLY INVOICE", titleFont);
            invTitle.setAlignment(Element.ALIGN_RIGHT);
            rightHeader.addElement(invTitle);
            Paragraph invNum = new Paragraph("Invoice No: " + inv.invoiceNumber(), boldFont);
            invNum.setAlignment(Element.ALIGN_RIGHT);
            rightHeader.addElement(invNum);
            Paragraph invDate = new Paragraph("Date: " + inv.invoiceDate().format(DATE_FMT), regularFont);
            invDate.setAlignment(Element.ALIGN_RIGHT);
            rightHeader.addElement(invDate);
            Paragraph invTime = new Paragraph("Time: " + inv.invoiceTime().format(TIME_FMT), regularFont);
            invTime.setAlignment(Element.ALIGN_RIGHT);
            rightHeader.addElement(invTime);
            Paragraph txn = new Paragraph("Txn ID: " + inv.transactionId(), mutedFont);
            txn.setAlignment(Element.ALIGN_RIGHT);
            rightHeader.addElement(txn);

            header.addCell(leftHeader);
            header.addCell(rightHeader);
            doc.add(header);

            doc.add(new Paragraph(" "));

            // Customer / Shop Box
            PdfPTable billTo = new PdfPTable(2);
            billTo.setWidthPercentage(100);
            billTo.setWidths(new float[]{65, 35});

            PdfPCell shopCell = new PdfPCell();
            shopCell.setBackgroundColor(ROSE_LIGHT);
            shopCell.setBorderColor(BORDER_GRAY);
            shopCell.setPadding(10);
            shopCell.addElement(new Paragraph("BILL TO (CUSTOMER / SHOP)", mutedFont));
            shopCell.addElement(new Paragraph(inv.shopName(), boldFont));
            shopCell.addElement(new Paragraph("Proprietor: " + inv.shopOwnerName(), regularFont));
            shopCell.addElement(new Paragraph("Mobile: " + inv.shopMobile(), regularFont));
            if (inv.shopAddress() != null && !inv.shopAddress().isBlank()) {
                shopCell.addElement(new Paragraph("Address: " + inv.shopAddress(), mutedFont));
            }

            PdfPCell statusCell = new PdfPCell();
            statusCell.setBackgroundColor(ROSE_LIGHT);
            statusCell.setBorderColor(BORDER_GRAY);
            statusCell.setPadding(10);
            statusCell.addElement(new Paragraph("PAYMENT STATUS", mutedFont));
            statusCell.addElement(new Paragraph(inv.paymentStatus(), brandFont));
            statusCell.addElement(new Paragraph("Currency: INR (Indian Rupee)", mutedFont));

            billTo.addCell(shopCell);
            billTo.addCell(statusCell);
            doc.add(billTo);

            doc.add(new Paragraph(" "));

            // Items Table
            PdfPTable itemsTable = new PdfPTable(6);
            itemsTable.setWidthPercentage(100);
            itemsTable.setWidths(new float[]{7, 37, 13, 13, 14, 16});

            String[] headers = {"#", "Product Description", "Quantity", "Unit", "Rate", "Amount"};
            for (int i = 0; i < headers.length; i++) {
                PdfPCell c = new PdfPCell(new Phrase(headers[i], whiteBold));
                c.setBackgroundColor(ROSE_PRIMARY);
                c.setBorderColor(ROSE_PRIMARY);
                c.setPadding(7);
                if (i >= 2 && i != 3) c.setHorizontalAlignment(Element.ALIGN_RIGHT);
                itemsTable.addCell(c);
            }

            int idx = 1;
            for (SaleItemDto item : inv.items()) {
                addCell(itemsTable, String.valueOf(idx++), regularFont, Element.ALIGN_LEFT);
                addCell(itemsTable, item.productName(), regularFont, Element.ALIGN_LEFT);
                addCell(itemsTable, formatQty(item.quantity()), regularFont, Element.ALIGN_RIGHT);
                addCell(itemsTable, item.unit(), regularFont, Element.ALIGN_LEFT);
                addCell(itemsTable, formatMoney(item.ratePerUnit()), regularFont, Element.ALIGN_RIGHT);
                addCell(itemsTable, formatMoney(item.lineAmount()), boldFont, Element.ALIGN_RIGHT);
            }
            doc.add(itemsTable);

            doc.add(new Paragraph(" "));

            // Totals Table
            PdfPTable totalsTable = new PdfPTable(2);
            totalsTable.setWidthPercentage(52);
            totalsTable.setHorizontalAlignment(Element.ALIGN_RIGHT);
            totalsTable.setWidths(new float[]{55, 45});

            addSummaryRow(totalsTable, "Subtotal", formatMoney(inv.subtotal()), regularFont, false);
            addSummaryRow(totalsTable, "Discount", "- " + formatMoney(inv.discount()), regularFont, false);
            addSummaryRow(totalsTable, "Grand Total", formatMoney(inv.grandTotal()), boldFont, true);
            addSummaryRow(totalsTable, "Amount Paid", formatMoney(inv.amountPaid()), regularFont, false);
            addSummaryRow(totalsTable, "Bill Balance", formatMoney(inv.remainingBalance()), boldFont, false);
            addSummaryRow(totalsTable, "Previous Outstanding", formatMoney(inv.previousOutstanding()), mutedFont, false);
            addSummaryRow(totalsTable, "Total Closing Balance", formatMoney(inv.closingOutstanding()), brandFont, true);

            doc.add(totalsTable);

            if (inv.notes() != null && !inv.notes().isBlank()) {
                doc.add(new Paragraph(" "));
                doc.add(new Paragraph("Notes: " + inv.notes(), mutedFont));
            }

            doc.add(new Paragraph(" "));
            Paragraph footer = new Paragraph(
                    "Thank you for your business! Generated by " + settings.businessName() + ".",
                    mutedFont);
            footer.setAlignment(Element.ALIGN_CENTER);
            doc.add(footer);

            doc.close();
            return out.toByteArray();
        } catch (Exception ex) {
            throw new RuntimeException("Failed to generate invoice PDF: " + ex.getMessage(), ex);
        }
    }

    public byte[] generateShopLedgerPdf(ShopLedgerResponse ledger, SettingsDto settings) {
        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Document doc = new Document(PageSize.A4.rotate(), 32, 32, 32, 32);
            PdfWriter.getInstance(doc, out);
            doc.open();

            Font brandFont = new Font(Font.HELVETICA, 16, Font.BOLD, ROSE_PRIMARY);
            Font boldFont = new Font(Font.HELVETICA, 9, Font.BOLD, TEXT_DARK);
            Font regularFont = new Font(Font.HELVETICA, 9, Font.NORMAL, TEXT_DARK);
            Font mutedFont = new Font(Font.HELVETICA, 8.5f, Font.NORMAL, TEXT_MUTED);
            Font whiteBold = new Font(Font.HELVETICA, 9, Font.BOLD, Color.WHITE);

            doc.add(new Paragraph(settings.businessName() + " - CUSTOMER LEDGER STATEMENT", brandFont));
            doc.add(new Paragraph("Shop: " + ledger.shop().shopName() + " (" + ledger.shop().ownerName() + ", " + ledger.shop().mobileNumber() + ")", boldFont));
            String rangeLabel = (ledger.fromDate() != null ? ledger.fromDate().format(DATE_FMT) : "Beginning")
                    + " to " + (ledger.toDate() != null ? ledger.toDate().format(DATE_FMT) : "Today");
            doc.add(new Paragraph("Period: " + rangeLabel, mutedFont));
            doc.add(new Paragraph(" "));

            PdfPTable summary = new PdfPTable(5);
            summary.setWidthPercentage(100);
            addMetricBox(summary, "Opening Balance", formatMoney(ledger.openingBalance()), mutedFont, boldFont);
            addMetricBox(summary, "New Sales", formatMoney(ledger.totalSales()), mutedFont, boldFont);
            addMetricBox(summary, "Payments Received", formatMoney(ledger.totalPayments()), mutedFont, boldFont);
            addMetricBox(summary, "Adjustments", formatMoney(ledger.totalAdjustments()), mutedFont, boldFont);
            addMetricBox(summary, "Closing Outstanding", formatMoney(ledger.closingBalance()), mutedFont, brandFont);
            doc.add(summary);
            doc.add(new Paragraph(" "));

            PdfPTable table = new PdfPTable(7);
            table.setWidthPercentage(100);
            table.setWidths(new float[]{12, 10, 12, 15, 27, 12, 12});

            String[] cols = {"Date", "Type", "Reference", "Description", "Debit (Sale)", "Credit (Paid)", "Balance"};
            for (int i = 0; i < cols.length; i++) {
                PdfPCell c = new PdfPCell(new Phrase(cols[i], whiteBold));
                c.setBackgroundColor(ROSE_PRIMARY);
                c.setBorderColor(ROSE_PRIMARY);
                c.setPadding(6);
                if (i >= 4) c.setHorizontalAlignment(Element.ALIGN_RIGHT);
                table.addCell(c);
            }

            for (LedgerEntryDto e : ledger.entries()) {
                addCell(table, e.entryDate().format(DATE_FMT), regularFont, Element.ALIGN_LEFT);
                addCell(table, e.entryType(), regularFont, Element.ALIGN_LEFT);
                addCell(table, e.referenceNumber() != null ? e.referenceNumber() : "-", regularFont, Element.ALIGN_LEFT);
                addCell(table, e.description(), regularFont, Element.ALIGN_LEFT);
                addCell(table, formatMoney(e.debitAmount()), regularFont, Element.ALIGN_RIGHT);
                addCell(table, formatMoney(e.creditAmount()), regularFont, Element.ALIGN_RIGHT);
                addCell(table, formatMoney(e.runningBalance()), boldFont, Element.ALIGN_RIGHT);
            }
            doc.add(table);
            doc.close();
            return out.toByteArray();
        } catch (Exception ex) {
            throw new RuntimeException("Failed to generate ledger PDF: " + ex.getMessage(), ex);
        }
    }

    public byte[] generateComprehensiveReportPdf(ComprehensiveReportDto report, SettingsDto settings) {
        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Document doc = new Document(PageSize.A4, 32, 32, 32, 32);
            PdfWriter.getInstance(doc, out);
            doc.open();

            Font brandFont = new Font(Font.HELVETICA, 16, Font.BOLD, ROSE_PRIMARY);
            Font sectionFont = new Font(Font.HELVETICA, 11.5f, Font.BOLD, TEXT_DARK);
            Font boldFont = new Font(Font.HELVETICA, 9, Font.BOLD, TEXT_DARK);
            Font regularFont = new Font(Font.HELVETICA, 9, Font.NORMAL, TEXT_DARK);
            Font mutedFont = new Font(Font.HELVETICA, 8.5f, Font.NORMAL, TEXT_MUTED);
            Font whiteBold = new Font(Font.HELVETICA, 9, Font.BOLD, Color.WHITE);

            doc.add(new Paragraph(settings.businessName() + " - FINANCIAL & BUSINESS REPORT", brandFont));
            doc.add(new Paragraph("Period: " + report.fromDate().format(DATE_FMT) + " to " + report.toDate().format(DATE_FMT), mutedFont));
            doc.add(new Paragraph(" "));

            ProfitLossReport pl = report.profitLoss();
            doc.add(new Paragraph("1. Profit & Loss Summary", sectionFont));
            doc.add(new Paragraph(" "));

            PdfPTable plTable = new PdfPTable(2);
            plTable.setWidthPercentage(100);
            plTable.setWidths(new float[]{65, 35});
            addSummaryRow(plTable, "Total Sales Revenue", formatMoney(pl.totalSales()), boldFont, false);
            addSummaryRow(plTable, "Total Payments Received (Cash Flow)", formatMoney(pl.totalPaymentsReceived()), regularFont, false);
            addSummaryRow(plTable, "Current Outstanding Receivables", formatMoney(pl.outstandingReceivables()), regularFont, false);
            addSummaryRow(plTable, "Medicine & Fertilizer Expenses", formatMoney(pl.medicineAndFertilizerExpenses()), regularFont, false);
            addSummaryRow(plTable, "Farm Maintenance Expenses", formatMoney(pl.farmMaintenanceExpenses()), regularFont, false);
            addSummaryRow(plTable, "Other Operational Expenses", formatMoney(pl.totalOtherExpenses()), regularFont, false);
            addSummaryRow(plTable, "Total Business Expenses", formatMoney(pl.totalExpenses()), boldFont, true);
            addSummaryRow(plTable, "Net Profit / Loss (Sales - Expenses)", formatMoney(pl.netProfitOrLoss()), brandFont, true);
            doc.add(plTable);
            doc.add(new Paragraph(" "));

            doc.add(new Paragraph("2. Shop-Wise Sales & Balances", sectionFont));
            doc.add(new Paragraph(" "));
            PdfPTable shopTable = new PdfPTable(4);
            shopTable.setWidthPercentage(100);
            shopTable.setWidths(new float[]{40, 20, 20, 20});
            String[] sCols = {"Shop Name", "Total Sales", "Paid in Period", "Current Due"};
            for (int i = 0; i < sCols.length; i++) {
                PdfPCell c = new PdfPCell(new Phrase(sCols[i], whiteBold));
                c.setBackgroundColor(ROSE_PRIMARY);
                c.setPadding(6);
                if (i > 0) c.setHorizontalAlignment(Element.ALIGN_RIGHT);
                shopTable.addCell(c);
            }
            for (ShopSalesChartPoint sp : report.shopWiseReport()) {
                addCell(shopTable, sp.shopName(), regularFont, Element.ALIGN_LEFT);
                addCell(shopTable, formatMoney(sp.totalSales()), regularFont, Element.ALIGN_RIGHT);
                addCell(shopTable, formatMoney(sp.totalPaid()), regularFont, Element.ALIGN_RIGHT);
                addCell(shopTable, formatMoney(sp.outstanding()), boldFont, Element.ALIGN_RIGHT);
            }
            doc.add(shopTable);
            doc.add(new Paragraph(" "));

            doc.add(new Paragraph("3. Product-Wise Rose Sales", sectionFont));
            doc.add(new Paragraph(" "));
            PdfPTable prodTable = new PdfPTable(4);
            prodTable.setWidthPercentage(100);
            prodTable.setWidths(new float[]{40, 20, 20, 20});
            String[] pCols = {"Product", "Flowers Sold", "Bundles Sold", "Revenue"};
            for (int i = 0; i < pCols.length; i++) {
                PdfPCell c = new PdfPCell(new Phrase(pCols[i], whiteBold));
                c.setBackgroundColor(ROSE_PRIMARY);
                c.setPadding(6);
                if (i > 0) c.setHorizontalAlignment(Element.ALIGN_RIGHT);
                prodTable.addCell(c);
            }
            for (ProductSalesChartPoint pp : report.productWiseReport()) {
                addCell(prodTable, pp.productName(), regularFont, Element.ALIGN_LEFT);
                addCell(prodTable, formatQty(pp.flowersQuantity()), regularFont, Element.ALIGN_RIGHT);
                addCell(prodTable, formatQty(pp.bundlesQuantity()), regularFont, Element.ALIGN_RIGHT);
                addCell(prodTable, formatMoney(pp.totalRevenue()), boldFont, Element.ALIGN_RIGHT);
            }
            doc.add(prodTable);

            doc.close();
            return out.toByteArray();
        } catch (Exception ex) {
            throw new RuntimeException("Failed to generate report PDF: " + ex.getMessage(), ex);
        }
    }

    public byte[] generateComprehensiveReportExcel(ComprehensiveReportDto report, SettingsDto settings) {
        try (Workbook wb = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            CellStyle headerStyle = wb.createCellStyle();
            org.apache.poi.ss.usermodel.Font hFont = wb.createFont();
            hFont.setBold(true);
            headerStyle.setFont(hFont);

            // Sheet 1: Profit & Loss
            Sheet plSheet = wb.createSheet("Profit & Loss");
            ProfitLossReport pl = report.profitLoss();
            Object[][] plRows = {
                    {"Business Name", settings.businessName()},
                    {"Report Period", report.fromDate() + " to " + report.toDate()},
                    {"Total Sales Revenue (INR)", pl.totalSales().doubleValue()},
                    {"Total Payments Received (INR)", pl.totalPaymentsReceived().doubleValue()},
                    {"Outstanding Receivables (INR)", pl.outstandingReceivables().doubleValue()},
                    {"Medicine & Fertilizer Expenses (INR)", pl.medicineAndFertilizerExpenses().doubleValue()},
                    {"Farm Maintenance Expenses (INR)", pl.farmMaintenanceExpenses().doubleValue()},
                    {"Total Farm Expenses (INR)", pl.totalFarmExpenses().doubleValue()},
                    {"Total Other Expenses (INR)", pl.totalOtherExpenses().doubleValue()},
                    {"Total Expenses (INR)", pl.totalExpenses().doubleValue()},
                    {"Net Profit / Loss (INR)", pl.netProfitOrLoss().doubleValue()},
                    {"Net Cash Flow (INR)", pl.netCashFlow().doubleValue()}
            };
            for (int r = 0; r < plRows.length; r++) {
                Row row = plSheet.createRow(r);
                org.apache.poi.ss.usermodel.Cell c0 = row.createCell(0);
                c0.setCellValue(String.valueOf(plRows[r][0]));
                c0.setCellStyle(headerStyle);
                org.apache.poi.ss.usermodel.Cell c1 = row.createCell(1);
                if (plRows[r][1] instanceof Double d) {
                    c1.setCellValue(d);
                } else {
                    c1.setCellValue(String.valueOf(plRows[r][1]));
                }
            }
            plSheet.autoSizeColumn(0);
            plSheet.autoSizeColumn(1);

            // Sheet 2: Shop-Wise Report
            Sheet shopSheet = wb.createSheet("Shop-Wise Report");
            Row shHeader = shopSheet.createRow(0);
            String[] shCols = {"Shop Name", "Total Sales (INR)", "Paid in Period (INR)", "Current Outstanding (INR)"};
            for (int i = 0; i < shCols.length; i++) {
                org.apache.poi.ss.usermodel.Cell c = shHeader.createCell(i);
                c.setCellValue(shCols[i]);
                c.setCellStyle(headerStyle);
            }
            int rIdx = 1;
            for (ShopSalesChartPoint sp : report.shopWiseReport()) {
                Row row = shopSheet.createRow(rIdx++);
                row.createCell(0).setCellValue(sp.shopName());
                row.createCell(1).setCellValue(sp.totalSales().doubleValue());
                row.createCell(2).setCellValue(sp.totalPaid().doubleValue());
                row.createCell(3).setCellValue(sp.outstanding().doubleValue());
            }
            for (int i = 0; i < shCols.length; i++) shopSheet.autoSizeColumn(i);

            // Sheet 3: Product-Wise Report
            Sheet prodSheet = wb.createSheet("Product-Wise Report");
            Row prHeader = prodSheet.createRow(0);
            String[] prCols = {"Product", "Flowers Sold", "Bundles Sold", "Total Revenue (INR)"};
            for (int i = 0; i < prCols.length; i++) {
                org.apache.poi.ss.usermodel.Cell c = prHeader.createCell(i);
                c.setCellValue(prCols[i]);
                c.setCellStyle(headerStyle);
            }
            rIdx = 1;
            for (ProductSalesChartPoint pp : report.productWiseReport()) {
                Row row = prodSheet.createRow(rIdx++);
                row.createCell(0).setCellValue(pp.productName());
                row.createCell(1).setCellValue(pp.flowersQuantity().doubleValue());
                row.createCell(2).setCellValue(pp.bundlesQuantity().doubleValue());
                row.createCell(3).setCellValue(pp.totalRevenue().doubleValue());
            }
            for (int i = 0; i < prCols.length; i++) prodSheet.autoSizeColumn(i);

            // Sheet 4: Expenses & Medicine Purchases
            Sheet expSheet = wb.createSheet("Expenses");
            Row exHeader = expSheet.createRow(0);
            String[] exCols = {"Date", "Source", "Category", "Description", "Payment Method", "Amount (INR)"};
            for (int i = 0; i < exCols.length; i++) {
                org.apache.poi.ss.usermodel.Cell c = exHeader.createCell(i);
                c.setCellValue(exCols[i]);
                c.setCellStyle(headerStyle);
            }
            rIdx = 1;
            for (MedicinePurchaseDto mp : report.medicinePurchases()) {
                Row row = expSheet.createRow(rIdx++);
                row.createCell(0).setCellValue(mp.purchaseDate().toString());
                row.createCell(1).setCellValue("Medicine & Fertilizer Purchase");
                row.createCell(2).setCellValue(mp.category());
                row.createCell(3).setCellValue(mp.medicineName() + " (" + mp.quantity() + " " + mp.unit() + ")");
                row.createCell(4).setCellValue(mp.paymentMethod());
                row.createCell(5).setCellValue(mp.totalAmount().doubleValue());
            }
            for (ExpenseDto ex : report.expenses()) {
                Row row = expSheet.createRow(rIdx++);
                row.createCell(0).setCellValue(ex.expenseDate().toString());
                row.createCell(1).setCellValue("Operational Expense");
                row.createCell(2).setCellValue(ex.category());
                row.createCell(3).setCellValue(ex.description());
                row.createCell(4).setCellValue(ex.paymentMethod());
                row.createCell(5).setCellValue(ex.amount().doubleValue());
            }
            for (int i = 0; i < exCols.length; i++) expSheet.autoSizeColumn(i);

            wb.write(out);
            return out.toByteArray();
        } catch (Exception ex) {
            throw new RuntimeException("Failed to generate Excel report: " + ex.getMessage(), ex);
        }
    }

    private void addCell(PdfPTable table, String text, Font font, int align) {
        PdfPCell c = new PdfPCell(new Phrase(text, font));
        c.setBorderColor(BORDER_GRAY);
        c.setPadding(6);
        c.setHorizontalAlignment(align);
        table.addCell(c);
    }

    private void addSummaryRow(PdfPTable table, String label, String value, Font font, boolean shaded) {
        PdfPCell c1 = new PdfPCell(new Phrase(label, font));
        c1.setBorderColor(BORDER_GRAY);
        c1.setPadding(6);
        if (shaded) c1.setBackgroundColor(ROSE_LIGHT);
        PdfPCell c2 = new PdfPCell(new Phrase(value, font));
        c2.setBorderColor(BORDER_GRAY);
        c2.setPadding(6);
        c2.setHorizontalAlignment(Element.ALIGN_RIGHT);
        if (shaded) c2.setBackgroundColor(ROSE_LIGHT);
        table.addCell(c1);
        table.addCell(c2);
    }

    private void addMetricBox(PdfPTable table, String label, String value, Font labelFont, Font valueFont) {
        PdfPCell c = new PdfPCell();
        c.setBorderColor(BORDER_GRAY);
        c.setBackgroundColor(ROSE_LIGHT);
        c.setPadding(8);
        c.addElement(new Paragraph(label, labelFont));
        c.addElement(new Paragraph(value, valueFont));
        table.addCell(c);
    }

    private String formatMoney(BigDecimal val) {
        BigDecimal safe = val != null ? val : BigDecimal.ZERO;
        NumberFormat nf = NumberFormat.getNumberInstance(Locale.of("en", "IN"));
        nf.setMinimumFractionDigits(2);
        nf.setMaximumFractionDigits(2);
        return "Rs. " + nf.format(safe);
    }

    private String formatQty(BigDecimal val) {
        BigDecimal safe = val != null ? val : BigDecimal.ZERO;
        return safe.stripTrailingZeros().scale() <= 0
                ? safe.toBigInteger().toString()
                : safe.toPlainString();
    }
}
