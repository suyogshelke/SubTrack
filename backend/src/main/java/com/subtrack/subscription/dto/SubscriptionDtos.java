package com.subtrack.subscription.dto;

import com.subtrack.common.enums.BillingFrequency;
import com.subtrack.common.enums.CapabilityGroup;
import com.subtrack.common.enums.CurrencyCode;
import com.subtrack.common.enums.SubscriptionStatus;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class SubscriptionDtos {
    private SubscriptionDtos() {}

    public record SubscriptionRequest(
            @NotBlank @Size(max = 120) String name,
            @NotBlank @Size(max = 100) String provider,
            @NotBlank String categoryId,
            @NotNull CapabilityGroup capabilityGroup,
            @NotNull @DecimalMin("0.01") BigDecimal amount,
            @NotNull CurrencyCode currency,
            @NotNull BillingFrequency billingFrequency,
            @Min(1) @Max(365) Integer customIntervalDays,
            @NotNull LocalDate startDate,
            @NotNull LocalDate nextBillingDate,
            @NotBlank @Size(max = 80) String paymentMethodLabel,
            @NotNull SubscriptionStatus status,
            boolean reminderEnabled,
            @Min(0) @Max(30) int reminderDaysBefore,
            @Size(max = 400) String notes,
            @Size(max = 190) String linkedEmail,
            @Size(max = 32) String linkedPhone
    ) {
        public SubscriptionRequest(
                String name,
                String provider,
                String categoryId,
                CapabilityGroup capabilityGroup,
                BigDecimal amount,
                CurrencyCode currency,
                BillingFrequency billingFrequency,
                Integer customIntervalDays,
                LocalDate startDate,
                LocalDate nextBillingDate,
                String paymentMethodLabel,
                SubscriptionStatus status,
                boolean reminderEnabled,
                int reminderDaysBefore,
                String notes
        ) {
            this(name, provider, categoryId, capabilityGroup, amount, currency, billingFrequency,
                    customIntervalDays, startDate, nextBillingDate, paymentMethodLabel, status,
                    reminderEnabled, reminderDaysBefore, notes, null, null);
        }
    }

    public record PriceHistoryDto(
            UUID id,
            BigDecimal previousAmount,
            BigDecimal newAmount,
            CurrencyCode currency,
            Instant changedAt,
            String source
    ) {}

    public record SubscriptionResponse(
            UUID id,
            String name,
            String provider,
            String categoryId,
            CapabilityGroup capabilityGroup,
            BigDecimal amount,
            CurrencyCode currency,
            BillingFrequency billingFrequency,
            Integer customIntervalDays,
            LocalDate startDate,
            LocalDate nextBillingDate,
            String paymentMethodLabel,
            SubscriptionStatus status,
            boolean reminderEnabled,
            int reminderDaysBefore,
            String notes,
            String linkedEmail,
            String linkedPhone,
            String logoColor,
            String logoBadge,
            List<PriceHistoryDto> priceHistory,
            Instant createdAt,
            Instant updatedAt
    ) {
        public SubscriptionResponse(
                UUID id,
                String name,
                String provider,
                String categoryId,
                CapabilityGroup capabilityGroup,
                BigDecimal amount,
                CurrencyCode currency,
                BillingFrequency billingFrequency,
                Integer customIntervalDays,
                LocalDate startDate,
                LocalDate nextBillingDate,
                String paymentMethodLabel,
                SubscriptionStatus status,
                boolean reminderEnabled,
                int reminderDaysBefore,
                String notes,
                String logoColor,
                String logoBadge,
                List<PriceHistoryDto> priceHistory,
                Instant createdAt,
                Instant updatedAt
        ) {
            this(id, name, provider, categoryId, capabilityGroup, amount, currency, billingFrequency,
                    customIntervalDays, startDate, nextBillingDate, paymentMethodLabel, status,
                    reminderEnabled, reminderDaysBefore, notes, null, null,
                    logoColor, logoBadge, priceHistory, createdAt, updatedAt);
        }
    }
}

