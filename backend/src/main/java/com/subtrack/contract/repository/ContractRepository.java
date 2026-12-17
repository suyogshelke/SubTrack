package com.subtrack.contract.repository;

import com.subtrack.contract.entity.Contract;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ContractRepository extends JpaRepository<Contract, UUID> {
    List<Contract> findByOrganizationIdOrderByRenewalDateAsc(UUID organizationId);
    Optional<Contract> findByIdAndOrganizationId(UUID id, UUID organizationId);
}

