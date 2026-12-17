package com.subtrack.license.service;

import com.subtrack.audit.service.AuditService;
import com.subtrack.common.enums.BillingFrequency;
import com.subtrack.common.enums.CurrencyCode;
import com.subtrack.common.exception.AppException;
import com.subtrack.license.entity.BusinessLicense;
import com.subtrack.license.entity.LicenseAssignment;
import com.subtrack.license.repository.BusinessLicenseRepository;
import com.subtrack.license.repository.LicenseAssignmentRepository;
import com.subtrack.organization.entity.OrganizationMember;
import com.subtrack.organization.repository.OrganizationMemberRepository;
import com.subtrack.organization.service.OrganizationAuthorizationService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Service
public class LicenseService {
    private final BusinessLicenseRepository licenseRepository;
    private final LicenseAssignmentRepository assignmentRepository;
    private final OrganizationMemberRepository memberRepository;
    private final OrganizationAuthorizationService authzService;
    private final AuditService auditService;

    public LicenseService(
            BusinessLicenseRepository licenseRepository,
            LicenseAssignmentRepository assignmentRepository,
            OrganizationMemberRepository memberRepository,
            OrganizationAuthorizationService authzService,
            AuditService auditService
    ) {
        this.licenseRepository = licenseRepository;
        this.assignmentRepository = assignmentRepository;
        this.memberRepository = memberRepository;
        this.authzService = authzService;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public List<BusinessLicense> listLicenses(UUID orgId, UUID userId) {
        authzService.requireMembership(orgId, userId);
        return licenseRepository.findByOrganizationId(orgId);
    }

    @Transactional(readOnly = true)
    public List<LicenseAssignment> listAssignments(UUID orgId, UUID userId) {
        authzService.requireMembership(orgId, userId);
        return assignmentRepository.findByOrganizationId(orgId);
    }

    @Transactional
    public BusinessLicense createPool(
            UUID orgId, UUID userId, String softwareName, String vendorName, UUID departmentId,
            String licenseType, int totalLicenses, BigDecimal costPerLicense,
            CurrencyCode currency, BillingFrequency billingCycle, LocalDate renewalDate, String ip
    ) {
        OrganizationMember actor = authzService.requireLicenseAdmin(orgId, userId);
        Instant now = Instant.now();

        BusinessLicense lic = new BusinessLicense();
        lic.setId(UUID.randomUUID());
        lic.setOrganizationId(orgId);
        lic.setDepartmentId(departmentId);
        lic.setSoftwareName(softwareName.trim());
        lic.setVendorName(vendorName.trim());
        lic.setLicenseType(licenseType != null ? licenseType : "PER_SEAT");
        lic.setTotalLicenses(totalLicenses);
        lic.setUsedLicenses(0);
        lic.setCostPerLicense(costPerLicense);
        lic.setCurrency(currency);
        lic.setBillingCycle(billingCycle);
        lic.setRenewalDate(renewalDate);
        lic.setCreatedAt(now);
        lic.setUpdatedAt(now);
        licenseRepository.save(lic);

        auditService.record(orgId, userId, actor.getFullName(), actor.getRole(),
                "LICENSE_POOL_CREATED", "BUSINESS_LICENSE", lic.getId().toString(),
                "Registered " + totalLicenses + " seat(s) for " + softwareName, ip);

        return lic;
    }

    @Transactional
    public LicenseAssignment assignSeat(UUID orgId, UUID userId, UUID licenseId, UUID employeeId, String ip) {
        OrganizationMember actor = authzService.requireLicenseAdmin(orgId, userId);

        BusinessLicense lic = licenseRepository.findByIdAndOrganizationId(licenseId, orgId)
                .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "LICENSE_NOT_FOUND", "License pool not found."));

        OrganizationMember employee = memberRepository.findById(employeeId)
                .filter(m -> m.getOrganizationId().equals(orgId))
                .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "MEMBER_NOT_FOUND", "Employee not found in organization."));

        if (assignmentRepository.existsByLicenseIdAndEmployeeId(licenseId, employeeId)) {
            throw new AppException(HttpStatus.CONFLICT, "ALREADY_ASSIGNED",
                    employee.getFullName() + " already holds a seat for " + lic.getSoftwareName());
        }

        if (lic.getUsedLicenses() >= lic.getTotalLicenses()) {
            throw new AppException(HttpStatus.CONFLICT, "LICENSE_CAPACITY_EXCEEDED",
                    "All " + lic.getTotalLicenses() + " seats of " + lic.getSoftwareName() + " are assigned.");
        }

        Instant now = Instant.now();
        lic.setUsedLicenses(lic.getUsedLicenses() + 1);
        lic.setUpdatedAt(now);
        licenseRepository.save(lic);

        LicenseAssignment asg = new LicenseAssignment();
        asg.setId(UUID.randomUUID());
        asg.setOrganizationId(orgId);
        asg.setLicenseId(licenseId);
        asg.setEmployeeId(employeeId);
        asg.setAssignedAt(now);
        asg.setLastActivityAt(now);
        asg.setActivitySource("MANUAL");
        asg.setStatus("ACTIVE");
        assignmentRepository.save(asg);

        auditService.record(orgId, userId, actor.getFullName(), actor.getRole(),
                "LICENSE_ASSIGNED", "LICENSE_ASSIGNMENT", asg.getId().toString(),
                "Assigned " + lic.getSoftwareName() + " seat to " + employee.getFullName(), ip);

        return asg;
    }

    @Transactional
    public void unassignSeat(UUID orgId, UUID userId, UUID licenseId, UUID assignmentId, String ip) {
        OrganizationMember actor = authzService.requireLicenseAdmin(orgId, userId);

        BusinessLicense lic = licenseRepository.findByIdAndOrganizationId(licenseId, orgId)
                .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "LICENSE_NOT_FOUND", "License pool not found."));

        LicenseAssignment asg = assignmentRepository.findByIdAndOrganizationIdAndLicenseId(assignmentId, orgId, licenseId)
                .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "ASSIGNMENT_NOT_FOUND", "Seat assignment not found."));

        assignmentRepository.delete(asg);
        lic.setUsedLicenses(Math.max(0, lic.getUsedLicenses() - 1));
        lic.setUpdatedAt(Instant.now());
        licenseRepository.save(lic);

        auditService.record(orgId, userId, actor.getFullName(), actor.getRole(),
                "LICENSE_UNASSIGNED", "LICENSE_ASSIGNMENT", assignmentId.toString(),
                "Reclaimed seat from " + lic.getSoftwareName(), ip);
    }
}

