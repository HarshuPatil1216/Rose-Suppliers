package com.prashantrose.service;

import com.prashantrose.entity.AuditLog;
import com.prashantrose.repository.AuditLogRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuditService {

    private final AuditLogRepository auditLogRepository;

    public AuditService(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    @Transactional
    public void record(String action, String entityType, String entityId, String summary, String ipAddress) {
        AuditLog log = new AuditLog();
        log.setAction(action);
        log.setEntityType(entityType);
        log.setEntityId(entityId);
        log.setSummary(summary);
        log.setIpAddress(ipAddress);
        auditLogRepository.save(log);
    }

    @Transactional
    public void record(String action, String entityType, String entityId, String summary) {
        record(action, entityType, entityId, summary, null);
    }
}
