package com.prashantrose.repository;

import com.prashantrose.entity.Medicine;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface MedicineRepository extends JpaRepository<Medicine, Long> {
    List<Medicine> findAllByOrderByNameAsc();
    List<Medicine> findByActiveTrueOrderByNameAsc();
}
