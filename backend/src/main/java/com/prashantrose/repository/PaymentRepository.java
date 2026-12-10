package com.prashantrose.repository;

import com.prashantrose.entity.Payment;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface PaymentRepository extends JpaRepository<Payment, Long> {
    @EntityGraph(attributePaths = {"shop", "invoice", "sale"})
    List<Payment> findByDeletedFalseOrderByPaymentDateDescPaymentTimeDescIdDesc();

    @EntityGraph(attributePaths = {"shop", "invoice", "sale"})
    List<Payment> findByDeletedFalseAndShopIdOrderByPaymentDateDescPaymentTimeDescIdDesc(Long shopId);

    @EntityGraph(attributePaths = {"shop", "invoice", "sale"})
    List<Payment> findByDeletedFalseAndPaymentDateBetweenOrderByPaymentDateDescPaymentTimeDescIdDesc(LocalDate from, LocalDate to);

    List<Payment> findByDeletedFalseAndInvoiceId(Long invoiceId);

    Optional<Payment> findBySaleIdAndDeletedFalse(Long saleId);

    long countByPaymentDate(LocalDate date);
}
