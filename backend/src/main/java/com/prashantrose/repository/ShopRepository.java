package com.prashantrose.repository;

import com.prashantrose.entity.Shop;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ShopRepository extends JpaRepository<Shop, Long> {
    List<Shop> findAllByOrderByShopNameAsc();
    List<Shop> findByStatusOrderByShopNameAsc(String status);
    long countByStatus(String status);
}
