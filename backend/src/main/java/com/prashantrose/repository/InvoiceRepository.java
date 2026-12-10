package com.prashantrose.repository;

import com.prashantrose.entity.Invoice;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface InvoiceRepository extends JpaRepository<Invoice, Long> {
    @EntityGraph(attributePaths = {"shop", "sale", "sale.items"})
    List<Invoice> findByDeletedFalseOrderByInvoiceDateDescInvoiceTimeDescIdDesc();

    @EntityGraph(attributePaths = {"shop", "sale", "sale.items"})
    List<Invoice> findByDeletedFalseAndShopIdOrderByInvoiceDateDescInvoiceTimeDescIdDesc(Long shopId);

    @EntityGraph(attributePaths = {"shop", "sale", "sale.items"})
    List<Invoice> findByDeletedFalseAndInvoiceDateBetweenOrderByInvoiceDateDescInvoiceTimeDescIdDesc(LocalDate from, LocalDate to);

    @EntityGraph(attributePaths = {"shop", "sale", "sale.items"})
    Optional<Invoice> findByIdAndDeletedFalse(Long id);

    Optional<Invoice> findBySaleIdAndDeletedFalse(Long saleId);
}
