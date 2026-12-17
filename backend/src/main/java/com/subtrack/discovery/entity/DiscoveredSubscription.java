package com.subtrack.discovery.entity;

import com.subtrack.common.enums.BillingFrequency;
import com.subtrack.common.enums.CapabilityGroup;
import com.subtrack.common.enums.CurrencyCode;
import com.subtrack.common.enums.SubscriptionStatus;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "discovered_subscriptions")
public class DiscoveredSubscription {
    @Id
    private UUID id;

    @Column(name = "owner_user_id")
    private UUID ownerUserId;

    @Column(name = "lookup_type", nullable = false, length = 16)
    private String lookupType;

    @Column(name = "lookup_value", nullable = false, length = 190)
    private String lookupValue;

    @Column(name = "service_name", nullable = false, length = 120)
    private String serviceName;

    @Column(name = "provider_name", nullable = false, length = 100)
    private String providerName;

    @Column(name = "category_slug", nullable = false, length = 60)
    private String categorySlug;

    @Enumerated(EnumType.STRING)
    @Column(name = "capability_group", nullable = false, length = 50)
    private CapabilityGroup capabilityGroup;

    @Column(nullable = false, precision = 19, scale = 4)
    private BigDecimal amount;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 3)
    private CurrencyCode currency = CurrencyCode.INR;

    @Enumerated(EnumType.STRING)
    @Column(name = "billing_frequency", nullable = false, length = 30)
    private BillingFrequency billingFrequency;

    @Column(name = "next_billing_date", nullable = false)
    private LocalDate nextBillingDate;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private SubscriptionStatus status = SubscriptionStatus.ACTIVE;

    @Column(name = "payment_method_label", nullable = false, length = 80)
    private String paymentMethodLabel;

    @Column(name = "source_label", nullable = false, length = 80)
    private String sourceLabel;

    @Column(name = "target_scope", nullable = false, length = 20)
    private String targetScope = "PERSONAL";

    @Column(name = "suggested_seats", nullable = false)
    private int suggestedSeats = 1;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getOwnerUserId() { return ownerUserId; }
    public void setOwnerUserId(UUID ownerUserId) { this.ownerUserId = ownerUserId; }
    public String getLookupType() { return lookupType; }
    public void setLookupType(String lookupType) { this.lookupType = lookupType; }
    public String getLookupValue() { return lookupValue; }
    public void setLookupValue(String lookupValue) { this.lookupValue = lookupValue; }
    public String getServiceName() { return serviceName; }
    public void setServiceName(String serviceName) { this.serviceName = serviceName; }
    public String getProviderName() { return providerName; }
    public void setProviderName(String providerName) { this.providerName = providerName; }
    public String getCategorySlug() { return categorySlug; }
    public void setCategorySlug(String categorySlug) { this.categorySlug = categorySlug; }
    public CapabilityGroup getCapabilityGroup() { return capabilityGroup; }
    public void setCapabilityGroup(CapabilityGroup capabilityGroup) { this.capabilityGroup = capabilityGroup; }
    public BigDecimal getAmount() { return amount; }
    public void setAmount(BigDecimal amount) { this.amount = amount; }
    public CurrencyCode getCurrency() { return currency; }
    public void setCurrency(CurrencyCode currency) { this.currency = currency; }
    public BillingFrequency getBillingFrequency() { return billingFrequency; }
    public void setBillingFrequency(BillingFrequency billingFrequency) { this.billingFrequency = billingFrequency; }
    public LocalDate getNextBillingDate() { return nextBillingDate; }
    public void setNextBillingDate(LocalDate nextBillingDate) { this.nextBillingDate = nextBillingDate; }
    public SubscriptionStatus getStatus() { return status; }
    public void setStatus(SubscriptionStatus status) { this.status = status; }
    public String getPaymentMethodLabel() { return paymentMethodLabel; }
    public void setPaymentMethodLabel(String paymentMethodLabel) { this.paymentMethodLabel = paymentMethodLabel; }
    public String getSourceLabel() { return sourceLabel; }
    public void setSourceLabel(String sourceLabel) { this.sourceLabel = sourceLabel; }
    public String getTargetScope() { return targetScope; }
    public void setTargetScope(String targetScope) { this.targetScope = targetScope; }
    public int getSuggestedSeats() { return suggestedSeats; }
    public void setSuggestedSeats(int suggestedSeats) { this.suggestedSeats = suggestedSeats; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}

