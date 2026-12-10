package com.prashantrose.repository;

import com.prashantrose.entity.MedicineUsage;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.List;

public interface MedicineUsageRepository extends JpaRepository<MedicineUsage, Long> {
    @EntityGraph(attributePaths = {"medicine"})
    List<MedicineUsage> findByDeletedFalseOrderByUsageDateDescIdDesc();

    @EntityGraph(attributePaths = {"medicine"})
    List<MedicineUsage> findByDeletedFalseAndUsageDateBetweenOrderByUsageDateDescIdDesc(LocalDate from, LocalDate to);
}
