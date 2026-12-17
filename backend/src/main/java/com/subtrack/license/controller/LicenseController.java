package com.subtrack.license.controller;

import com.subtrack.auth.UserPrincipal;
import com.subtrack.common.enums.BillingFrequency;
import com.subtrack.common.enums.CurrencyCode;
import com.subtrack.common.response.ApiResponse;
import com.subtrack.license.entity.BusinessLicense;
import com.subtrack.license.entity.LicenseAssignment;
import com.subtrack.license.service.LicenseService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/organizations/{orgId}/licenses")
public class LicenseController {
    private final LicenseService licenseService;

    public LicenseController(LicenseService licenseService) {
        this.licenseService = licenseService;
    }

    public record CreateLicenseRequest(
            @NotBlank String softwareName,
            @NotBlank String vendorName,
            UUID departmentId,
            String licenseType,
            @Min(1) int totalLicenses,
            @NotNull @DecimalMin("0.01") BigDecimal costPerLicense,
            @NotNull CurrencyCode currency,
            @NotNull BillingFrequency billingCycle,
            @NotNull LocalDate renewalDate
    ) {}

    public record AssignSeatRequest(@NotNull UUID employeeId) {}
    public record UnassignSeatRequest(@NotNull UUID assignmentId) {}

    @GetMapping
    public ApiResponse<List<BusinessLicense>> list(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID orgId
    ) {
        return ApiResponse.ok(licenseService.listLicenses(orgId, principal.getUserId()));
    }

    @GetMapping("/assignments")
    public ApiResponse<List<LicenseAssignment>> listAssignments(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID orgId
    ) {
        return ApiResponse.ok(licenseService.listAssignments(orgId, principal.getUserId()));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<BusinessLicense>> create(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID orgId,
            @Valid @RequestBody CreateLicenseRequest req,
            HttpServletRequest httpReq
    ) {
        BusinessLicense created = licenseService.createPool(
                orgId, principal.getUserId(), req.softwareName(), req.vendorName(),
                req.departmentId(), req.licenseType(), req.totalLicenses(),
                req.costPerLicense(), req.currency(), req.billingCycle(), req.renewalDate(),
                httpReq.getRemoteAddr()
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(created));
    }

    @PostMapping("/{licenseId}/assign")
    public ResponseEntity<ApiResponse<LicenseAssignment>> assign(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID orgId,
            @PathVariable UUID licenseId,
            @Valid @RequestBody AssignSeatRequest req,
            HttpServletRequest httpReq
    ) {
        LicenseAssignment asg = licenseService.assignSeat(
                orgId, principal.getUserId(), licenseId, req.employeeId(), httpReq.getRemoteAddr());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(asg));
    }

    @PostMapping("/{licenseId}/unassign")
    public ApiResponse<Void> unassign(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID orgId,
            @PathVariable UUID licenseId,
            @Valid @RequestBody UnassignSeatRequest req,
            HttpServletRequest httpReq
    ) {
        licenseService.unassignSeat(orgId, principal.getUserId(), licenseId, req.assignmentId(), httpReq.getRemoteAddr());
        return ApiResponse.ok(null);
    }
}

