package com.subtrack.discovery.dto;

import com.subtrack.common.enums.BillingFrequency;
import com.subtrack.common.enums.CapabilityGroup;
import com.subtrack.common.enums.CurrencyCode;
import com.subtrack.common.enums.SubscriptionStatus;
import com.subtrack.license.entity.BusinessLicense;
import com.subtrack.subscription.dto.SubscriptionDtos.SubscriptionResponse;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class DiscoveryDtos {
    private DiscoveryDtos() {}

    public record DiscoverySearchRequest(
            @NotBlank String query,
            String scope,
            UUID organizationId
    ) {
        public DiscoverySearchRequest(String query, String scope) {
            this(query, scope, null);
        }
    }

    public record DiscoveredItemDto(
            UUID id,
            String serviceName,
            String provider,
            String categoryId,
            CapabilityGroup capabilityGroup,
            BigDecimal amount,
            CurrencyCode currency,
            BillingFrequency billingFrequency,
            LocalDate nextBillingDate,
            SubscriptionStatus status,
            String paymentMethodLabel,
            String sourceLabel,
            String targetScope,
            int suggestedSeats,
            String notes,
            boolean alreadyTrackedPersonal,
            boolean alreadyTrackedBusiness
    ) {}

    public record DiscoverySearchResponse(
            String normalizedQuery,
            String lookupType,
            int matchedCount,
            int alreadyTrackedCount,
            String discoveryNote,
            List<DiscoveredItemDto> results
    ) {}

    public record DiscoveryImportRequest(
            @NotEmpty List<UUID> discoveryIds,
            UUID organizationId,
            String targetMode
    ) {
        public DiscoveryImportRequest(List<UUID> discoveryIds) {
            this(discoveryIds, null, "PERSONAL");
        }
    }

    public record DiscoveryImportResponse(
            int importedCount,
            int skippedDuplicates,
            UUID organizationId,
            String organizationName,
            List<SubscriptionResponse> importedSubscriptions,
            List<BusinessLicense> importedLicenses
    ) {}
}

