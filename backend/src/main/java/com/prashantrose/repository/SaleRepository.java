package com.prashantrose.repository;

import com.prashantrose.entity.Sale;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface SaleRepository extends JpaRepository<Sale, Long> {
    @EntityGraph(attributePaths = {"shop", "items"})
    List<Sale> findByDeletedFalseOrderBySaleDateDescSaleTimeDescIdDesc();

    @EntityGraph(attributePaths = {"shop", "items"})
    List<Sale> findByDeletedFalseAndSaleDateBetweenOrderBySaleDateDescSaleTimeDescIdDesc(LocalDate from, LocalDate to);

    @EntityGraph(attributePaths = {"shop", "items"})
    List<Sale> findByDeletedFalseAndShopIdOrderBySaleDateDescSaleTimeDescIdDesc(Long shopId);

    @EntityGraph(attributePaths = {"shop", "items"})
    Optional<Sale> findByIdAndDeletedFalse(Long id);

    Optional<Sale> findByIdempotencyKey(String idempotencyKey);

    long countBySaleDate(LocalDate saleDate);
}
