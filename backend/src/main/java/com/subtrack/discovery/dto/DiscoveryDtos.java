package com.subtrack.discovery.dto;

import com.subtrack.common.enums.BillingFrequency;
import com.subtrack.common.enums.CapabilityGroup;
import com.subtrack.common.enums.CurrencyCode;
import com.subtrack.common.enums.SubscriptionStatus;
import com.subtrack.license.entity.BusinessLicense;
import com.subtrack.subscription.dto.SubscriptionDtos.SubscriptionResponse;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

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
            Integer customIntervalDays,
            LocalDate nextBillingDate,
            SubscriptionStatus status,
            String paymentMethodLabel,
            String sourceLabel,
            String targetScope,
            int suggestedSeats,
            String notes,
            String linkedIdentifier,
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

    public record ScanTextRequest(
            @NotBlank String text,
            String linkedIdentifier,
            String scope
    ) {}

    public record ScanTextResponse(
            String linkedIdentifier,
            String lookupType,
            String extractorUsed,
            String note,
            List<DiscoveredItemDto> items
    ) {}

    public record DirectImportItem(
            @NotBlank String serviceName,
            @NotBlank String provider,
            @NotBlank String categoryId,
            @NotNull CapabilityGroup capabilityGroup,
            @NotNull @DecimalMin("0.01") BigDecimal amount,
            @NotNull CurrencyCode currency,
            @NotNull BillingFrequency billingFrequency,
            Integer customIntervalDays,
            LocalDate nextBillingDate,
            SubscriptionStatus status,
            String paymentMethodLabel,
            String sourceLabel,
            Integer suggestedSeats,
            String notes,
            String linkedEmail,
            String linkedPhone
    ) {}

    public record DiscoveryImportRequest(
            List<UUID> discoveryIds,
            List<DirectImportItem> items,
            UUID organizationId,
            String targetMode
    ) {}

    public record DiscoveryImportResponse(
            int importedCount,
            int skippedDuplicates,
            UUID organizationId,
            String organizationName,
            List<SubscriptionResponse> importedSubscriptions,
            List<BusinessLicense> importedLicenses
    ) {}
}
