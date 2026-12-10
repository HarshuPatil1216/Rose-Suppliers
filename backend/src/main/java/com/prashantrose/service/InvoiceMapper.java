package com.prashantrose.service;

import com.prashantrose.dto.BusinessDtos.InvoiceDto;
import com.prashantrose.dto.BusinessDtos.SaleItemDto;
import com.prashantrose.entity.Invoice;
import com.prashantrose.entity.SaleItem;

import java.util.List;

public final class InvoiceMapper {

    private InvoiceMapper() {}

    public static InvoiceDto toDto(Invoice inv) {
        List<SaleItemDto> items = inv.getSale().getItems().stream()
                .map(InvoiceMapper::toItemDto)
                .toList();

        return new InvoiceDto(
                inv.getId(),
                inv.getInvoiceNumber(),
                inv.getSale().getId(),
                inv.getSale().getTransactionId(),
                inv.getShop().getId(),
                inv.getShop().getShopName(),
                inv.getShop().getOwnerName(),
                inv.getShop().getMobileNumber(),
                inv.getShop().getAddress(),
                inv.getInvoiceDate(),
                inv.getInvoiceTime(),
                inv.getSubtotal(),
                inv.getDiscount(),
                inv.getGrandTotal(),
                inv.getAmountPaid(),
                inv.getPreviousOutstanding(),
                inv.getRemainingBalance(),
                inv.getClosingOutstanding(),
                inv.getPaymentStatus(),
                inv.getSale().getNotes(),
                items
        );
    }

    public static SaleItemDto toItemDto(SaleItem item) {
        return new SaleItemDto(
                item.getId(),
                item.getProduct() != null ? item.getProduct().getId() : null,
                item.getProductName(),
                item.getQuantity(),
                item.getUnit(),
                item.getRatePerUnit(),
                item.getLineAmount()
        );
    }
}
