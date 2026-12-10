package com.prashantrose.service;

import com.prashantrose.config.AppProperties;
import com.prashantrose.dto.BusinessDtos.*;
import com.prashantrose.entity.BusinessSettings;
import com.prashantrose.exception.ApiException;
import com.prashantrose.repository.AuditLogRepository;
import com.prashantrose.repository.BusinessSettingsRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class SettingsService {

    private final BusinessSettingsRepository settingsRepository;
    private final AuditLogRepository auditLogRepository;
    private final AppProperties appProperties;
    private final AuditService auditService;

    public SettingsService(
            BusinessSettingsRepository settingsRepository,
            AuditLogRepository auditLogRepository,
            AppProperties appProperties,
            AuditService auditService) {
        this.settingsRepository = settingsRepository;
        this.auditLogRepository = auditLogRepository;
        this.appProperties = appProperties;
        this.auditService = auditService;
    }

    @Transactional
    public BusinessSettings getOrCreateEntity() {
        return settingsRepository.findAll().stream().findFirst().orElseGet(() -> {
            BusinessSettings s = new BusinessSettings();
            s.setBusinessName("PRASHANT ROSE SUPPLIERS");
            s.setOwnerName(appProperties.getOwner().getName());
            s.setBusinessAddress("Rose Farm & Wholesale Supply Yard, Maharashtra, India");
            s.setContactNumber("+91 90677 58245");
            s.setInvoicePrefix("PRS");
            s.setCurrencyCode("INR");
            s.setCurrencySymbol("₹");
            s.setDefaultUnit("BUNDLES");
            return settingsRepository.save(s);
        });
    }

    @Transactional(readOnly = true)
    public SettingsDto getSettings() {
        BusinessSettings s = getOrCreateEntity();
        return toDto(s);
    }

    @Transactional
    public SettingsDto updateSettings(UpdateSettingsRequest req) {
        String unit = req.defaultUnit().trim().toUpperCase();
        if (!"FLOWERS".equals(unit) && !"BUNDLES".equals(unit)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_UNIT",
                    "Default unit must be either FLOWERS or BUNDLES.");
        }
        if (req.logoDataUrl() != null && !req.logoDataUrl().isBlank()) {
            if (!req.logoDataUrl().startsWith("data:image/")) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_LOGO",
                        "Business logo must be a valid image file (PNG, JPG, or SVG).");
            }
            if (req.logoDataUrl().length() > 1_500_000) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "LOGO_TOO_LARGE",
                        "Business logo image must be smaller than 1 MB.");
            }
        }

        BusinessSettings s = getOrCreateEntity();
        s.setBusinessName(req.businessName().trim());
        s.setOwnerName(req.ownerName().trim());
        s.setBusinessAddress(req.businessAddress() != null ? req.businessAddress().trim() : "");
        s.setContactNumber(req.contactNumber() != null ? req.contactNumber().trim() : "");
        s.setContactEmail(req.contactEmail() != null ? req.contactEmail().trim() : "");
        s.setInvoicePrefix(req.invoicePrefix().trim().toUpperCase());
        s.setDefaultUnit(unit);
        if (req.logoDataUrl() != null) {
            s.setLogoDataUrl(req.logoDataUrl().isBlank() ? null : req.logoDataUrl());
        }
        BusinessSettings saved = settingsRepository.save(s);

        auditService.record("SETTINGS_UPDATED", "SETTINGS", String.valueOf(saved.getId()),
                "Updated business settings for " + saved.getBusinessName());
        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public List<AuditLogDto> getAuditLogs() {
        return auditLogRepository.findTop200ByOrderByCreatedAtDesc().stream()
                .map(a -> new AuditLogDto(
                        a.getId(),
                        a.getAction(),
                        a.getEntityType(),
                        a.getEntityId(),
                        a.getSummary(),
                        a.getIpAddress(),
                        a.getCreatedAt()
                ))
                .toList();
    }

    private SettingsDto toDto(BusinessSettings s) {
        return new SettingsDto(
                s.getBusinessName(),
                s.getOwnerName(),
                AuthService.maskMobile(AuthService.normalizeMobile(appProperties.getOwner().getMobileNumber())),
                s.getBusinessAddress(),
                s.getContactNumber(),
                s.getContactEmail(),
                s.getInvoicePrefix(),
                s.getCurrencyCode(),
                s.getCurrencySymbol(),
                s.getDefaultUnit(),
                s.getLogoDataUrl()
        );
    }
}
