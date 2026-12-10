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

@Service
public class PaymentService {

    private final PaymentRepository paymentRepository;
    private final ShopRepository shopRepository;
    private final InvoiceRepository invoiceRepository;
    private final LedgerService ledgerService;
    private final AuditService auditService;

    public PaymentService(
            PaymentRepository paymentRepository,
            ShopRepository shopRepository,
            InvoiceRepository invoiceRepository,
            LedgerService ledgerService,
            AuditService auditService) {
        this.paymentRepository = paymentRepository;
        this.shopRepository = shopRepository;
        this.invoiceRepository = invoiceRepository;
        this.ledgerService = ledgerService;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public List<PaymentDto> listPayments(Long shopId, LocalDate fromDate, LocalDate toDate) {
        List<Payment> payments;
        if (shopId != null) {
            payments = paymentRepository.findByDeletedFalseAndShopIdOrderByPaymentDateDescPaymentTimeDescIdDesc(shopId);
        } else if (fromDate != null && toDate != null) {
            payments = paymentRepository.findByDeletedFalseAndPaymentDateBetweenOrderByPaymentDateDescPaymentTimeDescIdDesc(fromDate, toDate);
        } else {
            payments = paymentRepository.findByDeletedFalseOrderByPaymentDateDescPaymentTimeDescIdDesc();
        }
        return payments.stream()
                .filter(p -> fromDate == null || !p.getPaymentDate().isBefore(fromDate))
                .filter(p -> toDate == null || !p.getPaymentDate().isAfter(toDate))
                .map(PaymentMapper::toDto)
                .toList();
    }

    @Transactional
    public PaymentDto recordPayment(PaymentRequest req) {
        Shop shop = shopRepository.findById(req.shopId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SHOP_NOT_FOUND", "Shop not found."));

        BigDecimal amount = req.amount().setScale(2, RoundingMode.HALF_UP);
        String method = SaleService.normalizePaymentMethod(req.paymentMethod());
        LocalDate date = req.paymentDate() != null ? req.paymentDate() : LocalDate.now();
        LocalTime time = req.paymentTime() != null ? req.paymentTime() : LocalTime.now().withNano(0);

        Invoice targetInvoice = null;
        if (req.invoiceId() != null) {
            targetInvoice = invoiceRepository.findByIdAndDeletedFalse(req.invoiceId())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "INVOICE_NOT_FOUND", "Invoice not found."));
            if (!targetInvoice.getShop().getId().equals(shop.getId())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVOICE_SHOP_MISMATCH",
                        "Selected invoice does not belong to the selected shop.");
            }
            applyAmountToInvoice(targetInvoice, amount);
        } else {
            // Auto-allocate FIFO across unpaid/partial invoices of this shop for accurate status tracking
            List<Invoice> shopInvoices = invoiceRepository.findByDeletedFalseAndShopIdOrderByInvoiceDateDescInvoiceTimeDescIdDesc(shop.getId());
            List<Invoice> oldestFirst = shopInvoices.stream()
                    .filter(i -> !"PAID".equals(i.getPaymentStatus()) && i.getRemainingBalance().compareTo(BigDecimal.ZERO) > 0)
                    .sorted((a, b) -> {
                        int d = a.getInvoiceDate().compareTo(b.getInvoiceDate());
                        return d != 0 ? d : a.getId().compareTo(b.getId());
                    })
                    .toList();

            BigDecimal remainingToAllocate = amount;
            for (Invoice inv : oldestFirst) {
                if (remainingToAllocate.compareTo(BigDecimal.ZERO) <= 0) break;
                BigDecimal invDue = inv.getRemainingBalance();
                BigDecimal applied = remainingToAllocate.min(invDue);
                applyAmountToInvoice(inv, applied);
                remainingToAllocate = remainingToAllocate.subtract(applied);
            }
        }

        Payment payment = new Payment();
        payment.setPaymentReference(String.format("PAY-%s-%04d-%d",
                date.format(DateTimeFormatter.BASIC_ISO_DATE),
                paymentRepository.count() + 1,
                System.nanoTime() % 1000));
        payment.setShop(shop);
        payment.setInvoice(targetInvoice);
        payment.setPaymentDate(date);
        payment.setPaymentTime(time);
        payment.setAmount(amount);
        payment.setPaymentMethod(method);
        payment.setNotes(req.notes() != null ? req.notes().trim() : "");
        Payment saved = paymentRepository.save(payment);

        String desc = targetInvoice != null
                ? "Payment received (" + method + ") against Invoice " + targetInvoice.getInvoiceNumber()
                : "Payment received (" + method + ") towards shop account";

        ledgerService.appendEntry(
                shop,
                date,
                time,
                "PAYMENT",
                saved.getId(),
                saved.getPaymentReference(),
                desc,
                BigDecimal.ZERO,
                amount
        );

        auditService.record("PAYMENT_RECORDED", "PAYMENT", String.valueOf(saved.getId()),
                "Recorded ₹" + amount + " (" + method + ") from " + shop.getShopName());

        return PaymentMapper.toDto(saved);
    }

    private void applyAmountToInvoice(Invoice inv, BigDecimal appliedAmount) {
        BigDecimal newPaid = inv.getAmountPaid().add(appliedAmount).setScale(2, RoundingMode.HALF_UP);
        BigDecimal newRemaining = inv.getGrandTotal().subtract(newPaid).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
        inv.setAmountPaid(newPaid);
        inv.setRemainingBalance(newRemaining);
        inv.setPaymentStatus(SaleService.resolvePaymentStatus(inv.getGrandTotal(), newPaid));
        invoiceRepository.save(inv);
    }
}
