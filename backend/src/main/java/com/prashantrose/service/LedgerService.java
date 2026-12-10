package com.prashantrose.service;

import com.prashantrose.dto.BusinessDtos.LedgerEntryDto;
import com.prashantrose.entity.Shop;
import com.prashantrose.entity.ShopLedger;
import com.prashantrose.repository.ShopLedgerRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

@Service
public class LedgerService {

    private final ShopLedgerRepository ledgerRepository;

    public LedgerService(ShopLedgerRepository ledgerRepository) {
        this.ledgerRepository = ledgerRepository;
    }

    @Transactional
    public void appendEntry(
            Shop shop,
            LocalDate date,
            LocalTime time,
            String entryType,
            Long referenceId,
            String referenceNumber,
            String description,
            BigDecimal debitAmount,
            BigDecimal creditAmount) {

        ShopLedger entry = new ShopLedger();
        entry.setShop(shop);
        entry.setEntryDate(date);
        entry.setEntryTime(time);
        entry.setEntryType(entryType);
        entry.setReferenceId(referenceId);
        entry.setReferenceNumber(referenceNumber);
        entry.setDescription(description);
        entry.setDebitAmount(debitAmount.setScale(2, RoundingMode.HALF_UP));
        entry.setCreditAmount(creditAmount.setScale(2, RoundingMode.HALF_UP));
        entry.setRunningBalance(BigDecimal.ZERO);
        ledgerRepository.save(entry);
        recalculateShopLedger(shop.getId());
    }

    @Transactional
    public void deleteByReference(Long shopId, String entryType, Long referenceId) {
        ledgerRepository.deleteByShopIdAndEntryTypeAndReferenceId(shopId, entryType, referenceId);
        recalculateShopLedger(shopId);
    }

    @Transactional
    public void recalculateShopLedger(Long shopId) {
        List<ShopLedger> entries = ledgerRepository.findByShopIdOrderByEntryDateAscEntryTimeAscIdAsc(shopId);
        BigDecimal balance = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        for (ShopLedger entry : entries) {
            balance = balance.add(entry.getDebitAmount()).subtract(entry.getCreditAmount())
                    .setScale(2, RoundingMode.HALF_UP);
            entry.setRunningBalance(balance);
        }
        ledgerRepository.saveAll(entries);
    }

    @Transactional(readOnly = true)
    public BigDecimal getCurrentOutstanding(Long shopId) {
        return ledgerRepository.findTopByShopIdOrderByEntryDateDescEntryTimeDescIdDesc(shopId)
                .map(ShopLedger::getRunningBalance)
                .orElse(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
    }

    public LedgerEntryDto toDto(ShopLedger e) {
        return new LedgerEntryDto(
                e.getId(),
                e.getEntryDate(),
                e.getEntryTime(),
                e.getEntryType(),
                e.getReferenceNumber(),
                e.getDescription(),
                e.getDebitAmount(),
                e.getCreditAmount(),
                e.getRunningBalance()
        );
    }
}
