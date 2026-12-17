package com.subtrack.organization.entity;

import com.subtrack.common.enums.CurrencyCode;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "organizations")
public class Organization {
    @Id
    private UUID id;

    @Column(nullable = false, length = 150)
    private String name;

    @Column(nullable = false, unique = true, length = 120)
    private String slug;

    @Column(name = "owner_id", nullable = false)
    private UUID ownerId;

    @Column(name = "company_email", nullable = false, length = 190)
    private String companyEmail;

    @Column(length = 80)
    private String industry;

    @Column(name = "subscription_plan", nullable = false, length = 50)
    private String subscriptionPlan = "Business Growth";

    @Enumerated(EnumType.STRING)
    @Column(name = "default_currency", nullable = false, columnDefinition = "CHAR(3)")
    private CurrencyCode defaultCurrency = CurrencyCode.INR;

    @Column(name = "annual_saas_budget", nullable = false, precision = 19, scale = 4)
    private BigDecimal annualSaasBudget = BigDecimal.ZERO;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getSlug() { return slug; }
    public void setSlug(String slug) { this.slug = slug; }
    public UUID getOwnerId() { return ownerId; }
    public void setOwnerId(UUID ownerId) { this.ownerId = ownerId; }
    public String getCompanyEmail() { return companyEmail; }
    public void setCompanyEmail(String companyEmail) { this.companyEmail = companyEmail; }
    public String getIndustry() { return industry; }
    public void setIndustry(String industry) { this.industry = industry; }
    public String getSubscriptionPlan() { return subscriptionPlan; }
    public void setSubscriptionPlan(String subscriptionPlan) { this.subscriptionPlan = subscriptionPlan; }
    public CurrencyCode getDefaultCurrency() { return defaultCurrency; }
    public void setDefaultCurrency(CurrencyCode defaultCurrency) { this.defaultCurrency = defaultCurrency; }
    public BigDecimal getAnnualSaasBudget() { return annualSaasBudget; }
    public void setAnnualSaasBudget(BigDecimal annualSaasBudget) { this.annualSaasBudget = annualSaasBudget; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}

