package com.subtrack.audit.service;

import com.subtrack.audit.entity.AuditLog;
import com.subtrack.audit.repository.AuditLogRepository;
import com.subtrack.common.enums.OrgRole;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.UUID;

@Service
public class AuditService {
    private final AuditLogRepository auditLogRepository;

    public AuditService(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    public void record(
            UUID organizationId,
            UUID userId,
            String actorName,
            OrgRole actorRole,
            String action,
            String resourceType,
            String resourceId,
            String summary,
            String ipAddress
    ) {
        AuditLog log = new AuditLog();
        log.setId(UUID.randomUUID());
        log.setOrganizationId(organizationId);
        log.setUserId(userId);
        log.setActorName(actorName);
        log.setActorRole(actorRole);
        log.setAction(action);
        log.setResourceType(resourceType);
        log.setResourceId(resourceId);
        log.setSummary(summary);
        log.setIpAddress(ipAddress != null ? ipAddress : "0.0.0.0");
        log.setCreatedAt(Instant.now());
        auditLogRepository.save(log);
    }
}

