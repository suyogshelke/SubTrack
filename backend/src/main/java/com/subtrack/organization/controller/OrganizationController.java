package com.subtrack.organization.controller;

import com.subtrack.audit.service.AuditService;
import com.subtrack.auth.UserPrincipal;
import com.subtrack.common.enums.CurrencyCode;
import com.subtrack.common.enums.OrgRole;
import com.subtrack.common.exception.AppException;
import com.subtrack.common.response.ApiResponse;
import com.subtrack.organization.entity.Department;
import com.subtrack.organization.entity.Organization;
import com.subtrack.organization.entity.OrganizationMember;
import com.subtrack.organization.repository.DepartmentRepository;
import com.subtrack.organization.repository.OrganizationMemberRepository;
import com.subtrack.organization.repository.OrganizationRepository;
import com.subtrack.organization.service.OrganizationAuthorizationService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/organizations")
public class OrganizationController {
    private final OrganizationRepository organizationRepository;
    private final DepartmentRepository departmentRepository;
    private final OrganizationMemberRepository memberRepository;
    private final OrganizationAuthorizationService authzService;
    private final AuditService auditService;

    public OrganizationController(
            OrganizationRepository organizationRepository,
            DepartmentRepository departmentRepository,
            OrganizationMemberRepository memberRepository,
            OrganizationAuthorizationService authzService,
            AuditService auditService
    ) {
        this.organizationRepository = organizationRepository;
        this.departmentRepository = departmentRepository;
        this.memberRepository = memberRepository;
        this.authzService = authzService;
        this.auditService = auditService;
    }

    public record CreateOrgRequest(@NotBlank String name, @NotBlank @Email String companyEmail, String industry) {}
    public record InviteMemberRequest(
            @NotBlank String fullName,
            @NotBlank @Email String email,
            @NotNull UUID departmentId,
            @NotNull OrgRole role
    ) {}
    public record CreateDepartmentRequest(@NotBlank String name, @NotNull BigDecimal monthlyBudget, CurrencyCode currency) {}

    @GetMapping
    public ApiResponse<List<Organization>> listMyOrgs(@AuthenticationPrincipal UserPrincipal principal) {
        List<UUID> orgIds = memberRepository.findByUserId(principal.getUserId())
                .stream().map(OrganizationMember::getOrganizationId).toList();
        return ApiResponse.ok(organizationRepository.findAllById(orgIds));
    }

    @PostMapping
    @Transactional
    public ResponseEntity<ApiResponse<Organization>> createOrg(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CreateOrgRequest req
    ) {
        Instant now = Instant.now();
        Organization org = new Organization();
        org.setId(UUID.randomUUID());
        org.setName(req.name().trim());
        org.setSlug("org-" + org.getId().toString().substring(0, 8));
        org.setOwnerId(principal.getUserId());
        org.setCompanyEmail(req.companyEmail().trim());
        org.setIndustry(req.industry());
        org.setAnnualSaasBudget(new BigDecimal("1200000.00"));
        org.setCreatedAt(now);
        org.setUpdatedAt(now);
        organizationRepository.save(org);

        OrganizationMember owner = new OrganizationMember();
        owner.setId(UUID.randomUUID());
        owner.setOrganizationId(org.getId());
        owner.setUserId(principal.getUserId());
        owner.setFullName(principal.getUsername());
        owner.setEmail(principal.getUsername());
        owner.setRole(OrgRole.OWNER);
        owner.setInviteStatus("ACTIVE");
        owner.setJoinedAt(LocalDate.now());
        owner.setAvatarInitials("OW");
        memberRepository.save(owner);

        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(org));
    }

    @GetMapping("/{orgId}")
    public ApiResponse<Organization> getOrg(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID orgId
    ) {
        authzService.requireMembership(orgId, principal.getUserId());
        Organization org = organizationRepository.findById(orgId)
                .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "ORG_NOT_FOUND", "Organization not found."));
        return ApiResponse.ok(org);
    }

    @GetMapping("/{orgId}/departments")
    public ApiResponse<List<Department>> listDepartments(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID orgId
    ) {
        authzService.requireMembership(orgId, principal.getUserId());
        return ApiResponse.ok(departmentRepository.findByOrganizationId(orgId));
    }

    @PostMapping("/{orgId}/departments")
    @Transactional
    public ResponseEntity<ApiResponse<Department>> createDepartment(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID orgId,
            @Valid @RequestBody CreateDepartmentRequest req
    ) {
        authzService.requireLicenseAdmin(orgId, principal.getUserId());
        Department dept = new Department();
        dept.setId(UUID.randomUUID());
        dept.setOrganizationId(orgId);
        dept.setName(req.name().trim());
        dept.setMonthlyBudget(req.monthlyBudget());
        dept.setCurrency(req.currency() != null ? req.currency() : CurrencyCode.INR);
        dept.setCreatedAt(Instant.now());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(departmentRepository.save(dept)));
    }

    @GetMapping("/{orgId}/members")
    public ApiResponse<List<OrganizationMember>> listMembers(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID orgId
    ) {
        authzService.requireMembership(orgId, principal.getUserId());
        return ApiResponse.ok(memberRepository.findByOrganizationId(orgId));
    }

    @PostMapping("/{orgId}/members/invite")
    @Transactional
    public ResponseEntity<ApiResponse<OrganizationMember>> inviteMember(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID orgId,
            @Valid @RequestBody InviteMemberRequest req,
            HttpServletRequest httpReq
    ) {
        OrganizationMember actor = authzService.requireLicenseAdmin(orgId, principal.getUserId());
        if (memberRepository.existsByOrganizationIdAndEmailIgnoreCase(orgId, req.email().trim())) {
            throw new AppException(HttpStatus.CONFLICT, "MEMBER_EXISTS", "Employee already exists in organization.");
        }

        OrganizationMember m = new OrganizationMember();
        m.setId(UUID.randomUUID());
        m.setOrganizationId(orgId);
        m.setFullName(req.fullName().trim());
        m.setEmail(req.email().trim().toLowerCase());
        m.setDepartmentId(req.departmentId());
        m.setRole(req.role());
        m.setInviteStatus("INVITED");
        m.setJoinedAt(LocalDate.now());
        String[] parts = req.fullName().trim().split("\\s+");
        m.setAvatarInitials(parts.length >= 2
                ? ("" + parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase()
                : req.fullName().trim().substring(0, Math.min(2, req.fullName().trim().length())).toUpperCase());
        memberRepository.save(m);

        auditService.record(orgId, principal.getUserId(), actor.getFullName(), actor.getRole(),
                "MEMBER_INVITED", "ORGANIZATION_MEMBER", m.getId().toString(),
                "Invited " + m.getFullName() + " (" + m.getEmail() + ") as " + m.getRole(),
                httpReq.getRemoteAddr());

        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(m));
    }
}

