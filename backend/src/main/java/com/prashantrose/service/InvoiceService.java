package com.prashantrose.service;

import com.prashantrose.dto.BusinessDtos.InvoiceDto;
import com.prashantrose.entity.Invoice;
import com.prashantrose.exception.ApiException;
import com.prashantrose.repository.InvoiceRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Service
public class InvoiceService {

    private final InvoiceRepository invoiceRepository;

    public InvoiceService(InvoiceRepository invoiceRepository) {
        this.invoiceRepository = invoiceRepository;
    }

    @Transactional(readOnly = true)
    public List<InvoiceDto> listInvoices(String search, Long shopId, LocalDate fromDate, LocalDate toDate, String status) {
        List<Invoice> invoices;
        if (shopId != null) {
            invoices = invoiceRepository.findByDeletedFalseAndShopIdOrderByInvoiceDateDescInvoiceTimeDescIdDesc(shopId);
        } else if (fromDate != null && toDate != null) {
            invoices = invoiceRepository.findByDeletedFalseAndInvoiceDateBetweenOrderByInvoiceDateDescInvoiceTimeDescIdDesc(fromDate, toDate);
        } else {
            invoices = invoiceRepository.findByDeletedFalseOrderByInvoiceDateDescInvoiceTimeDescIdDesc();
        }

        String q = search == null ? "" : search.trim().toLowerCase();
        String st = status == null ? "" : status.trim().toUpperCase();

        return invoices.stream()
                .filter(i -> fromDate == null || !i.getInvoiceDate().isBefore(fromDate))
                .filter(i -> toDate == null || !i.getInvoiceDate().isAfter(toDate))
                .filter(i -> st.isEmpty() || "ALL".equals(st) || st.equals(i.getPaymentStatus()))
                .filter(i -> q.isEmpty()
                        || i.getInvoiceNumber().toLowerCase().contains(q)
                        || i.getShop().getShopName().toLowerCase().contains(q)
                        || i.getSale().getTransactionId().toLowerCase().contains(q))
                .map(InvoiceMapper::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public InvoiceDto getInvoice(Long id) {
        Invoice inv = invoiceRepository.findByIdAndDeletedFalse(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "INVOICE_NOT_FOUND", "Invoice not found."));
        return InvoiceMapper.toDto(inv);
    }
}
