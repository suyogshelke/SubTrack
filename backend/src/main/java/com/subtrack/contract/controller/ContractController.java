package com.subtrack.contract.controller;

import com.subtrack.audit.service.AuditService;
import com.subtrack.auth.UserPrincipal;
import com.subtrack.common.enums.ContractApprovalStatus;
import com.subtrack.common.exception.AppException;
import com.subtrack.common.response.ApiResponse;
import com.subtrack.contract.entity.Contract;
import com.subtrack.contract.repository.ContractRepository;
import com.subtrack.organization.entity.OrganizationMember;
import com.subtrack.organization.service.OrganizationAuthorizationService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/organizations/{orgId}/contracts")
public class ContractController {
    private final ContractRepository contractRepository;
    private final OrganizationAuthorizationService authzService;
    private final AuditService auditService;

    public ContractController(
            ContractRepository contractRepository,
            OrganizationAuthorizationService authzService,
            AuditService auditService
    ) {
        this.contractRepository = contractRepository;
        this.authzService = authzService;
        this.auditService = auditService;
    }

    public record ApprovalRequest(@NotNull ContractApprovalStatus approvalStatus, UUID renewalOwnerId) {}

    @GetMapping
    public ApiResponse<List<Contract>> list(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID orgId
    ) {
        authzService.requireMembership(orgId, principal.getUserId());
        return ApiResponse.ok(contractRepository.findByOrganizationIdOrderByRenewalDateAsc(orgId));
    }

    @PatchMapping("/{contractId}/approval")
    @Transactional
    public ApiResponse<Contract> updateApproval(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID orgId,
            @PathVariable UUID contractId,
            @Valid @RequestBody ApprovalRequest req,
            HttpServletRequest httpReq
    ) {
        OrganizationMember actor = authzService.requireContractApprover(orgId, principal.getUserId());
        Contract ctr = contractRepository.findByIdAndOrganizationId(contractId, orgId)
                .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "CONTRACT_NOT_FOUND", "Contract not found."));

        ctr.setApprovalStatus(req.approvalStatus());
        if (req.renewalOwnerId() != null) {
            ctr.setRenewalOwnerId(req.renewalOwnerId());
        }
        ctr.setUpdatedAt(Instant.now());
        contractRepository.save(ctr);

        auditService.record(orgId, principal.getUserId(), actor.getFullName(), actor.getRole(),
                "CONTRACT_APPROVAL_UPDATED", "CONTRACT", contractId.toString(),
                "Marked " + ctr.getContractName() + " as " + req.approvalStatus(), httpReq.getRemoteAddr());

        return ApiResponse.ok(ctr);
    }
}

