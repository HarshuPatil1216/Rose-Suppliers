package com.prashantrose.repository;

import com.prashantrose.entity.ShopLedger;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface ShopLedgerRepository extends JpaRepository<ShopLedger, Long> {
    List<ShopLedger> findByShopIdOrderByEntryDateAscEntryTimeAscIdAsc(Long shopId);
    Optional<ShopLedger> findTopByShopIdOrderByEntryDateDescEntryTimeDescIdDesc(Long shopId);
    void deleteByShopIdAndEntryTypeAndReferenceId(Long shopId, String entryType, Long referenceId);
}
