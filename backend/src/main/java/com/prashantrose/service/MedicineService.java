package com.prashantrose.service;

import com.prashantrose.dto.BusinessDtos.*;
import com.prashantrose.entity.Medicine;
import com.prashantrose.entity.MedicinePurchase;
import com.prashantrose.entity.MedicineUsage;
import com.prashantrose.exception.ApiException;
import com.prashantrose.repository.MedicinePurchaseRepository;
import com.prashantrose.repository.MedicineRepository;
import com.prashantrose.repository.MedicineUsageRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;

@Service
public class MedicineService {

    private static final Set<String> VALID_CATEGORIES = Set.of(
            "FUNGICIDE", "INSECTICIDE", "FERTILIZER", "PESTICIDE", "GROWTH_PROMOTER", "OTHER"
    );

    private final MedicineRepository medicineRepository;
    private final MedicinePurchaseRepository purchaseRepository;
    private final MedicineUsageRepository usageRepository;
    private final AuditService auditService;

    public MedicineService(
            MedicineRepository medicineRepository,
            MedicinePurchaseRepository purchaseRepository,
            MedicineUsageRepository usageRepository,
            AuditService auditService) {
        this.medicineRepository = medicineRepository;
        this.purchaseRepository = purchaseRepository;
        this.usageRepository = usageRepository;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public List<MedicineDto> listMedicines() {
        return medicineRepository.findAllByOrderByNameAsc().stream().map(this::toDto).toList();
    }

    @Transactional
    public MedicineDto createMedicine(MedicineRequest req) {
        String cat = normalizeCategory(req.category());
        Medicine m = new Medicine();
        m.setName(req.name().trim());
        m.setCategory(cat);
        m.setUnit(req.unit().trim().toUpperCase());
        m.setCurrentStock(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
        m.setNotes(req.notes() != null ? req.notes().trim() : "");
        m.setActive(req.active() == null || req.active());
        Medicine saved = medicineRepository.save(m);

        auditService.record("MEDICINE_CREATED", "MEDICINE", String.valueOf(saved.getId()),
                "Added medicine/fertilizer item: " + saved.getName() + " (" + saved.getCategory() + ")");
        return toDto(saved);
    }

    @Transactional
    public MedicineDto updateMedicine(Long id, MedicineRequest req) {
        Medicine m = getMedicineEntity(id);
        m.setName(req.name().trim());
        m.setCategory(normalizeCategory(req.category()));
        m.setUnit(req.unit().trim().toUpperCase());
        m.setNotes(req.notes() != null ? req.notes().trim() : "");
        if (req.active() != null) {
            m.setActive(req.active());
        }
        Medicine saved = medicineRepository.save(m);
        auditService.record("MEDICINE_UPDATED", "MEDICINE", String.valueOf(saved.getId()),
                "Updated medicine/fertilizer item: " + saved.getName());
        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public List<MedicinePurchaseDto> listPurchases(LocalDate fromDate, LocalDate toDate) {
        List<MedicinePurchase> list = (fromDate != null && toDate != null)
                ? purchaseRepository.findByDeletedFalseAndPurchaseDateBetweenOrderByPurchaseDateDescIdDesc(fromDate, toDate)
                : purchaseRepository.findByDeletedFalseOrderByPurchaseDateDescIdDesc();
        return list.stream().map(this::toPurchaseDto).toList();
    }

    @Transactional
    public MedicinePurchaseDto recordPurchase(MedicinePurchaseRequest req) {
        Medicine medicine = getMedicineEntity(req.medicineId());
        BigDecimal qty = req.quantity().setScale(2, RoundingMode.HALF_UP);
        BigDecimal rate = req.rate().setScale(2, RoundingMode.HALF_UP);
        BigDecimal total = qty.multiply(rate).setScale(2, RoundingMode.HALF_UP);
        String method = req.paymentMethod() != null && !req.paymentMethod().isBlank()
                ? SaleService.normalizePaymentMethod(req.paymentMethod())
                : "CASH";

        MedicinePurchase p = new MedicinePurchase();
        p.setMedicine(medicine);
        p.setPurchaseDate(req.purchaseDate() != null ? req.purchaseDate() : LocalDate.now());
        p.setQuantity(qty);
        p.setUnit(req.unit() != null && !req.unit().isBlank() ? req.unit().trim().toUpperCase() : medicine.getUnit());
        p.setRate(rate);
        p.setTotalAmount(total);
        p.setSupplierName(req.supplierName() != null ? req.supplierName().trim() : "");
        p.setPaymentMethod(method);
        p.setNotes(req.notes() != null ? req.notes().trim() : "");
        MedicinePurchase saved = purchaseRepository.save(p);

        medicine.setCurrentStock(medicine.getCurrentStock().add(qty).setScale(2, RoundingMode.HALF_UP));
        medicineRepository.save(medicine);

        auditService.record("MEDICINE_PURCHASED", "MEDICINE_PURCHASE", String.valueOf(saved.getId()),
                "Purchased " + qty + " " + saved.getUnit() + " of " + medicine.getName() + " for ₹" + total);
        return toPurchaseDto(saved);
    }

    @Transactional
    public void deletePurchase(Long id) {
        MedicinePurchase p = purchaseRepository.findById(id)
                .filter(x -> !x.isDeleted())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PURCHASE_NOT_FOUND", "Purchase record not found."));
        Medicine m = p.getMedicine();
        m.setCurrentStock(m.getCurrentStock().subtract(p.getQuantity()).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP));
        medicineRepository.save(m);
        p.setDeleted(true);
        purchaseRepository.save(p);
        auditService.record("MEDICINE_PURCHASE_DELETED", "MEDICINE_PURCHASE", String.valueOf(id),
                "Removed purchase entry for " + m.getName());
    }

    @Transactional(readOnly = true)
    public List<MedicineUsageDto> listUsage(LocalDate fromDate, LocalDate toDate) {
        List<MedicineUsage> list = (fromDate != null && toDate != null)
                ? usageRepository.findByDeletedFalseAndUsageDateBetweenOrderByUsageDateDescIdDesc(fromDate, toDate)
                : usageRepository.findByDeletedFalseOrderByUsageDateDescIdDesc();
        return list.stream().map(this::toUsageDto).toList();
    }

    @Transactional
    public MedicineUsageDto recordUsage(MedicineUsageRequest req) {
        Medicine medicine = getMedicineEntity(req.medicineId());
        BigDecimal usedQty = req.usedQuantity().setScale(2, RoundingMode.HALF_UP);
        if (usedQty.compareTo(medicine.getCurrentStock()) > 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INSUFFICIENT_STOCK",
                    "Used quantity (" + usedQty + ") exceeds available stock (" + medicine.getCurrentStock()
                            + " " + medicine.getUnit() + "). Record a purchase first.");
        }

        MedicineUsage usage = new MedicineUsage();
        usage.setMedicine(medicine);
        usage.setUsageDate(req.usageDate() != null ? req.usageDate() : LocalDate.now());
        usage.setUsedQuantity(usedQty);
        usage.setUnit(req.unit() != null && !req.unit().isBlank() ? req.unit().trim().toUpperCase() : medicine.getUnit());
        usage.setNotes(req.notes() != null ? req.notes().trim() : "");
        MedicineUsage saved = usageRepository.save(usage);

        medicine.setCurrentStock(medicine.getCurrentStock().subtract(usedQty).setScale(2, RoundingMode.HALF_UP));
        medicineRepository.save(medicine);

        auditService.record("MEDICINE_USED", "MEDICINE_USAGE", String.valueOf(saved.getId()),
                "Recorded usage of " + usedQty + " " + saved.getUnit() + " of " + medicine.getName());
        return toUsageDto(saved);
    }

    @Transactional
    public void deleteUsage(Long id) {
        MedicineUsage u = usageRepository.findById(id)
                .filter(x -> !x.isDeleted())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USAGE_NOT_FOUND", "Usage record not found."));
        Medicine m = u.getMedicine();
        m.setCurrentStock(m.getCurrentStock().add(u.getUsedQuantity()).setScale(2, RoundingMode.HALF_UP));
        medicineRepository.save(m);
        u.setDeleted(true);
        usageRepository.save(u);
        auditService.record("MEDICINE_USAGE_DELETED", "MEDICINE_USAGE", String.valueOf(id),
                "Removed usage entry for " + m.getName());
    }

    private Medicine getMedicineEntity(Long id) {
        return medicineRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "MEDICINE_NOT_FOUND", "Medicine/fertilizer not found."));
    }

    private String normalizeCategory(String category) {
        String c = category == null ? "" : category.trim().toUpperCase().replace(" ", "_");
        if (!VALID_CATEGORIES.contains(c)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CATEGORY",
                    "Category must be FUNGICIDE, INSECTICIDE, FERTILIZER, PESTICIDE, GROWTH_PROMOTER, or OTHER.");
        }
        return c;
    }

    private MedicineDto toDto(Medicine m) {
        return new MedicineDto(m.getId(), m.getName(), m.getCategory(), m.getUnit(), m.getCurrentStock(), m.getNotes(), m.isActive());
    }

    public MedicinePurchaseDto toPurchaseDto(MedicinePurchase p) {
        return new MedicinePurchaseDto(
                p.getId(),
                p.getMedicine().getId(),
                p.getMedicine().getName(),
                p.getMedicine().getCategory(),
                p.getPurchaseDate(),
                p.getQuantity(),
                p.getUnit(),
                p.getRate(),
                p.getTotalAmount(),
                p.getSupplierName(),
                p.getPaymentMethod(),
                p.getNotes()
        );
    }

    private MedicineUsageDto toUsageDto(MedicineUsage u) {
        return new MedicineUsageDto(
                u.getId(),
                u.getMedicine().getId(),
                u.getMedicine().getName(),
                u.getMedicine().getCategory(),
                u.getUsageDate(),
                u.getUsedQuantity(),
                u.getUnit(),
                u.getNotes()
        );
    }
}
