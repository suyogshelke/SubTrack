package com.subtrack.license.repository;

import com.subtrack.license.entity.BusinessLicense;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface BusinessLicenseRepository extends JpaRepository<BusinessLicense, UUID> {
    List<BusinessLicense> findByOrganizationId(UUID organizationId);
    Optional<BusinessLicense> findByIdAndOrganizationId(UUID id, UUID organizationId);
}

