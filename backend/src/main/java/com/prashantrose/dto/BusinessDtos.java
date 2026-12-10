package com.prashantrose.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

public class BusinessDtos {

    // --- Settings ---
    public record SettingsDto(
            String businessName,
            String ownerName,
            String authorizedLoginMobile,
            String businessAddress,
            String contactNumber,
            String contactEmail,
            String invoicePrefix,
            String currencyCode,
            String currencySymbol,
            String defaultUnit,
            String logoDataUrl
    ) {}

    public record UpdateSettingsRequest(
            @NotBlank(message = "Business name is required.") String businessName,
            @NotBlank(message = "Owner name is required.") String ownerName,
            String businessAddress,
            String contactNumber,
            String contactEmail,
            @NotBlank(message = "Invoice prefix is required.")
            @Size(max = 20, message = "Invoice prefix must be 20 characters or less.")
            String invoicePrefix,
            @NotBlank(message = "Default unit is required.") String defaultUnit,
            String logoDataUrl
    ) {}

    // --- Products ---
    public record ProductDto(
            Long id,
            String name,
            String defaultUnit,
            BigDecimal defaultRate,
            boolean active
    ) {}

    public record ProductRequest(
            @NotBlank(message = "Product name is required.") String name,
            @NotBlank(message = "Default unit is required.") String defaultUnit,
            @NotNull(message = "Default rate is required.")
            @DecimalMin(value = "0.00", message = "Rate cannot be negative.")
            BigDecimal defaultRate,
            Boolean active
    ) {}

    // --- Shops ---
    public record ShopSummaryDto(
            Long id,
            String shopName,
            String ownerName,
            String mobileNumber,
            String address,
            LocalDate registrationDate,
            String status,
            String notes,
            BigDecimal totalRosesFlowers,
            BigDecimal totalRosesBundles,
            BigDecimal totalSales,
            BigDecimal totalPaid,
            BigDecimal outstandingBalance
    ) {}

    public record ShopRequest(
            @NotBlank(message = "Shop name is required.") String shopName,
            @NotBlank(message = "Shop owner name is required.") String ownerName,
            @NotBlank(message = "Mobile number is required.") String mobileNumber,
            String address,
            LocalDate registrationDate,
            String notes
    ) {}

    public record ShopRateDto(
            Long productId,
            String productName,
            String unit,
            BigDecimal rate,
            boolean isCustom
    ) {}

    public record UpdateShopRateRequest(
            @NotNull Long productId,
            @NotBlank String unit,
            @NotNull @DecimalMin("0.00") BigDecimal customRate
    ) {}

    public record ShopProfileDto(
            ShopSummaryDto shop,
            List<ShopRateDto> productRates,
            List<LedgerEntryDto> ledgerEntries,
            List<InvoiceDto> invoices,
            List<PaymentDto> payments
    ) {}

    // --- Sales ---
    public record SaleItemRequest(
            Long productId,
            @NotBlank(message = "Product name is required.") String productName,
            @NotNull(message = "Quantity is required.")
            @DecimalMin(value = "0.01", message = "Quantity must be greater than zero.")
            BigDecimal quantity,
            @NotBlank(message = "Unit is required.") String unit,
            @NotNull(message = "Rate is required.")
            @DecimalMin(value = "0.00", message = "Rate cannot be negative.")
            BigDecimal ratePerUnit
    ) {}

    public record SaleRequest(
            @NotNull(message = "Please select a shop.") Long shopId,
            LocalDate saleDate,
            LocalTime saleTime,
            @NotEmpty(message = "At least one rose item is required.")
            @Valid List<SaleItemRequest> items,
            @DecimalMin(value = "0.00", message = "Discount cannot be negative.") BigDecimal discount,
            @DecimalMin(value = "0.00", message = "Payment received cannot be negative.") BigDecimal paymentReceived,
            String paymentMethod,
            String notes,
            String idempotencyKey
    ) {}

    public record SaleItemDto(
            Long id,
            Long productId,
            String productName,
            BigDecimal quantity,
            String unit,
            BigDecimal ratePerUnit,
            BigDecimal lineAmount
    ) {}

    public record SaleDto(
            Long id,
            String transactionId,
            Long shopId,
            String shopName,
            LocalDate saleDate,
            LocalTime saleTime,
            BigDecimal subtotal,
            BigDecimal discount,
            BigDecimal finalAmount,
            BigDecimal paymentReceived,
            String paymentMethod,
            BigDecimal remainingBalance,
            String notes,
            Long invoiceId,
            String invoiceNumber,
            String paymentStatus,
            List<SaleItemDto> items
    ) {}

    // --- Invoices ---
    public record InvoiceDto(
            Long id,
            String invoiceNumber,
            Long saleId,
            String transactionId,
            Long shopId,
            String shopName,
            String shopOwnerName,
            String shopMobile,
            String shopAddress,
            LocalDate invoiceDate,
            LocalTime invoiceTime,
            BigDecimal subtotal,
            BigDecimal discount,
            BigDecimal grandTotal,
            BigDecimal amountPaid,
            BigDecimal previousOutstanding,
            BigDecimal remainingBalance,
            BigDecimal closingOutstanding,
            String paymentStatus,
            String notes,
            List<SaleItemDto> items
    ) {}

    // --- Payments ---
    public record PaymentRequest(
            @NotNull(message = "Please select a shop.") Long shopId,
            Long invoiceId,
            LocalDate paymentDate,
            LocalTime paymentTime,
            @NotNull(message = "Payment amount is required.")
            @DecimalMin(value = "0.01", message = "Payment amount must be greater than zero.")
            BigDecimal amount,
            @NotBlank(message = "Payment method is required.") String paymentMethod,
            String notes
    ) {}

    public record PaymentDto(
            Long id,
            String paymentReference,
            Long shopId,
            String shopName,
            Long saleId,
            Long invoiceId,
            String invoiceNumber,
            LocalDate paymentDate,
            LocalTime paymentTime,
            BigDecimal amount,
            String paymentMethod,
            String notes
    ) {}

    // --- Ledger ---
    public record LedgerEntryDto(
            Long id,
            LocalDate entryDate,
            LocalTime entryTime,
            String entryType,
            String referenceNumber,
            String description,
            BigDecimal debitAmount,
            BigDecimal creditAmount,
            BigDecimal runningBalance
    ) {}

    public record LedgerAdjustmentRequest(
            LocalDate entryDate,
            @NotBlank(message = "Adjustment type is required (DEBIT or CREDIT).") String adjustmentType,
            @NotNull @DecimalMin("0.01") BigDecimal amount,
            @NotBlank(message = "Description is required.") String description
    ) {}

    public record ShopLedgerResponse(
            ShopSummaryDto shop,
            LocalDate fromDate,
            LocalDate toDate,
            BigDecimal openingBalance,
            BigDecimal totalSales,
            BigDecimal totalPayments,
            BigDecimal totalAdjustments,
            BigDecimal closingBalance,
            List<LedgerEntryDto> entries
    ) {}

    // --- Medicines & Fertilizers ---
    public record MedicineDto(
            Long id,
            String name,
            String category,
            String unit,
            BigDecimal currentStock,
            String notes,
            boolean active
    ) {}

    public record MedicineRequest(
            @NotBlank(message = "Medicine / Fertilizer name is required.") String name,
            @NotBlank(message = "Category is required.") String category,
            @NotBlank(message = "Unit is required.") String unit,
            String notes,
            Boolean active
    ) {}

    public record MedicinePurchaseRequest(
            @NotNull(message = "Please select a medicine or fertilizer.") Long medicineId,
            LocalDate purchaseDate,
            @NotNull @DecimalMin("0.01") BigDecimal quantity,
            String unit,
            @NotNull @DecimalMin("0.00") BigDecimal rate,
            String supplierName,
            String paymentMethod,
            String notes
    ) {}

    public record MedicinePurchaseDto(
            Long id,
            Long medicineId,
            String medicineName,
            String category,
            LocalDate purchaseDate,
            BigDecimal quantity,
            String unit,
            BigDecimal rate,
            BigDecimal totalAmount,
            String supplierName,
            String paymentMethod,
            String notes
    ) {}

    public record MedicineUsageRequest(
            @NotNull(message = "Please select a medicine or fertilizer.") Long medicineId,
            LocalDate usageDate,
            @NotNull @DecimalMin("0.01") BigDecimal usedQuantity,
            String unit,
            String notes
    ) {}

    public record MedicineUsageDto(
            Long id,
            Long medicineId,
            String medicineName,
            String category,
            LocalDate usageDate,
            BigDecimal usedQuantity,
            String unit,
            String notes
    ) {}

    // --- Expenses ---
    public record ExpenseRequest(
            LocalDate expenseDate,
            @NotBlank(message = "Category is required.") String category,
            @NotBlank(message = "Description is required.") String description,
            @NotNull @DecimalMin("0.01") BigDecimal amount,
            @NotBlank(message = "Payment method is required.") String paymentMethod,
            String notes
    ) {}

    public record ExpenseDto(
            Long id,
            LocalDate expenseDate,
            String category,
            String description,
            BigDecimal amount,
            String paymentMethod,
            String notes
    ) {}

    // --- Dashboard & Reports ---
    public record DailyChartPoint(
            String date,
            String label,
            BigDecimal sales,
            BigDecimal income,
            BigDecimal expenses,
            BigDecimal flowersSold,
            BigDecimal bundlesSold
    ) {}

    public record MonthlyChartPoint(
            String month,
            String label,
            BigDecimal sales,
            BigDecimal income,
            BigDecimal expenses,
            BigDecimal profit
    ) {}

    public record ShopSalesChartPoint(
            Long shopId,
            String shopName,
            BigDecimal totalSales,
            BigDecimal totalPaid,
            BigDecimal outstanding
    ) {}

    public record ProductSalesChartPoint(
            String productName,
            BigDecimal flowersQuantity,
            BigDecimal bundlesQuantity,
            BigDecimal totalRevenue
    ) {}

    public record DashboardResponse(
            BigDecimal todayTotalSales,
            BigDecimal todayFlowersSold,
            BigDecimal todayBundlesSold,
            BigDecimal todayIncome,
            BigDecimal todayExpenses,
            BigDecimal monthlySales,
            BigDecimal monthlyExpenses,
            BigDecimal monthlyProfit,
            long totalShops,
            long activeShops,
            BigDecimal totalPendingPayments,
            BigDecimal totalFlowersSold,
            BigDecimal totalBundlesSold,
            List<DailyChartPoint> dailySalesGraph,
            List<MonthlyChartPoint> monthlyFinanceGraph,
            List<ShopSalesChartPoint> shopWiseSales,
            List<ProductSalesChartPoint> rosesQuantityReport,
            List<InvoiceDto> recentInvoices
    ) {}

    public record CategoryBreakdown(
            String category,
            BigDecimal amount
    ) {}

    public record ProfitLossReport(
            LocalDate fromDate,
            LocalDate toDate,
            BigDecimal totalSales,
            BigDecimal totalPaymentsReceived,
            BigDecimal outstandingReceivables,
            BigDecimal medicineAndFertilizerExpenses,
            BigDecimal farmMaintenanceExpenses,
            BigDecimal totalFarmExpenses,
            BigDecimal totalOtherExpenses,
            BigDecimal totalExpenses,
            BigDecimal netProfitOrLoss,
            BigDecimal netCashFlow,
            List<CategoryBreakdown> expenseBreakdown
    ) {}

    public record ComprehensiveReportDto(
            LocalDate fromDate,
            LocalDate toDate,
            ProfitLossReport profitLoss,
            List<ShopSalesChartPoint> shopWiseReport,
            List<ProductSalesChartPoint> productWiseReport,
            List<CategoryBreakdown> paymentMethodReport,
            List<ExpenseDto> expenses,
            List<MedicinePurchaseDto> medicinePurchases,
            List<PaymentDto> payments,
            List<SaleDto> sales
    ) {}

    public record AuditLogDto(
            Long id,
            String action,
            String entityType,
            String entityId,
            String summary,
            String ipAddress,
            Instant createdAt
    ) {}
}
