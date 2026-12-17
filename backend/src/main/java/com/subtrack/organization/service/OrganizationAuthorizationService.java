package com.subtrack.organization.service;

import com.subtrack.common.enums.OrgRole;
import com.subtrack.common.exception.AppException;
import com.subtrack.organization.entity.OrganizationMember;
import com.subtrack.organization.repository.OrganizationMemberRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
public class OrganizationAuthorizationService {
    private final OrganizationMemberRepository memberRepository;

    public OrganizationAuthorizationService(OrganizationMemberRepository memberRepository) {
        this.memberRepository = memberRepository;
    }

    public OrganizationMember requireMembership(UUID organizationId, UUID userId) {
        return memberRepository.findByOrganizationIdAndUserId(organizationId, userId)
                .orElseThrow(() -> new AppException(
                        HttpStatus.FORBIDDEN,
                        "ORG_ACCESS_DENIED",
                        "You do not have access to this organization."
                ));
    }

    public OrganizationMember requireLicenseAdmin(UUID organizationId, UUID userId) {
        OrganizationMember member = requireMembership(organizationId, userId);
        if (!member.getRole().canManageLicenses()) {
            throw new AppException(HttpStatus.FORBIDDEN, "INSUFFICIENT_ORG_ROLE",
                    "Admin or Owner role required for license management.");
        }
        return member;
    }

    public OrganizationMember requireContractApprover(UUID organizationId, UUID userId) {
        OrganizationMember member = requireMembership(organizationId, userId);
        if (!member.getRole().canApproveContracts()) {
            throw new AppException(HttpStatus.FORBIDDEN, "INSUFFICIENT_ORG_ROLE",
                    "Owner, Admin, or Finance role required for contract approvals.");
        }
        return member;
    }

    public OrganizationMember requireAuditViewer(UUID organizationId, UUID userId) {
        OrganizationMember member = requireMembership(organizationId, userId);
        if (!member.getRole().canViewAuditLogs()) {
            throw new AppException(HttpStatus.FORBIDDEN, "INSUFFICIENT_ORG_ROLE",
                    "Owner, Admin, or Finance role required to view audit logs.");
        }
        return member;
    }

    public boolean isAtLeast(OrgRole role, OrgRole target) {
        return role.ordinal() <= target.ordinal();
    }
}

