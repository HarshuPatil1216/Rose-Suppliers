package com.prashantrose.service;

import com.prashantrose.dto.BusinessDtos.PaymentDto;
import com.prashantrose.entity.Payment;

public final class PaymentMapper {

    private PaymentMapper() {}

    public static PaymentDto toDto(Payment p) {
        return new PaymentDto(
                p.getId(),
                p.getPaymentReference(),
                p.getShop().getId(),
                p.getShop().getShopName(),
                p.getSale() != null ? p.getSale().getId() : null,
                p.getInvoice() != null ? p.getInvoice().getId() : null,
                p.getInvoice() != null ? p.getInvoice().getInvoiceNumber() : null,
                p.getPaymentDate(),
                p.getPaymentTime(),
                p.getAmount(),
                p.getPaymentMethod(),
                p.getNotes()
        );
    }
}
