package com.prashantrose.repository;

import com.prashantrose.entity.ShopProductRate;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface ShopProductRateRepository extends JpaRepository<ShopProductRate, Long> {
    List<ShopProductRate> findByShopId(Long shopId);
    Optional<ShopProductRate> findByShopIdAndProductIdAndUnit(Long shopId, Long productId, String unit);
}
