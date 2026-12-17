package com.subtrack.audit.controller;

import com.subtrack.audit.entity.AuditLog;
import com.subtrack.audit.repository.AuditLogRepository;
import com.subtrack.auth.UserPrincipal;
import com.subtrack.common.response.ApiResponse;
import com.subtrack.organization.service.OrganizationAuthorizationService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/organizations/{orgId}/audit-logs")
public class AuditController {
    private final AuditLogRepository auditLogRepository;
    private final OrganizationAuthorizationService authzService;

    public AuditController(AuditLogRepository auditLogRepository, OrganizationAuthorizationService authzService) {
        this.auditLogRepository = auditLogRepository;
        this.authzService = authzService;
    }

    @GetMapping
    public ApiResponse<List<AuditLog>> list(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID orgId
    ) {
        authzService.requireAuditViewer(orgId, principal.getUserId());
        return ApiResponse.ok(auditLogRepository.findByOrganizationIdOrderByCreatedAtDesc(orgId));
    }
}

