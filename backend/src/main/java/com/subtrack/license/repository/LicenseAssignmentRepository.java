package com.subtrack.license.repository;

import com.subtrack.license.entity.LicenseAssignment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface LicenseAssignmentRepository extends JpaRepository<LicenseAssignment, UUID> {
    List<LicenseAssignment> findByOrganizationId(UUID organizationId);
    Optional<LicenseAssignment> findByIdAndOrganizationIdAndLicenseId(UUID id, UUID organizationId, UUID licenseId);
    boolean existsByLicenseIdAndEmployeeId(UUID licenseId, UUID employeeId);
}

