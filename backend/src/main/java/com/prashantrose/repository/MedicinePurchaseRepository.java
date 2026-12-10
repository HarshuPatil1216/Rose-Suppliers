package com.prashantrose.repository;

import com.prashantrose.entity.MedicinePurchase;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.List;

public interface MedicinePurchaseRepository extends JpaRepository<MedicinePurchase, Long> {
    @EntityGraph(attributePaths = {"medicine"})
    List<MedicinePurchase> findByDeletedFalseOrderByPurchaseDateDescIdDesc();

    @EntityGraph(attributePaths = {"medicine"})
    List<MedicinePurchase> findByDeletedFalseAndPurchaseDateBetweenOrderByPurchaseDateDescIdDesc(LocalDate from, LocalDate to);
}
