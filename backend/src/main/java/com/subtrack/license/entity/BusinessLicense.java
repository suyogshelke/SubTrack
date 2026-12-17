package com.subtrack.license.entity;

import com.subtrack.common.enums.BillingFrequency;
import com.subtrack.common.enums.CurrencyCode;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "business_licenses")
public class BusinessLicense {
    @Id
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "department_id")
    private UUID departmentId;

    @Column(name = "software_name", nullable = false, length = 120)
    private String softwareName;

    @Column(name = "vendor_name", nullable = false, length = 100)
    private String vendorName;

    @Column(name = "license_type", nullable = false, length = 30)
    private String licenseType = "PER_SEAT";

    @Column(name = "total_licenses", nullable = false)
    private int totalLicenses;

    @Column(name = "used_licenses", nullable = false)
    private int usedLicenses;

    @Column(name = "cost_per_license", nullable = false, precision = 19, scale = 4)
    private BigDecimal costPerLicense;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, columnDefinition = "CHAR(3)")
    private CurrencyCode currency = CurrencyCode.INR;

    @Enumerated(EnumType.STRING)
    @Column(name = "billing_cycle", nullable = false, length = 30)
    private BillingFrequency billingCycle = BillingFrequency.MONTHLY;

    @Column(name = "renewal_date", nullable = false)
    private LocalDate renewalDate;

    @Column(nullable = false, length = 30)
    private String status = "ACTIVE";

    @Column(name = "logo_color", nullable = false, length = 16)
    private String logoColor = "#9B8CFF";

    @Version
    private long version;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getOrganizationId() { return organizationId; }
    public void setOrganizationId(UUID organizationId) { this.organizationId = organizationId; }
    public UUID getDepartmentId() { return departmentId; }
    public void setDepartmentId(UUID departmentId) { this.departmentId = departmentId; }
    public String getSoftwareName() { return softwareName; }
    public void setSoftwareName(String softwareName) { this.softwareName = softwareName; }
    public String getVendorName() { return vendorName; }
    public void setVendorName(String vendorName) { this.vendorName = vendorName; }
    public String getLicenseType() { return licenseType; }
    public void setLicenseType(String licenseType) { this.licenseType = licenseType; }
    public int getTotalLicenses() { return totalLicenses; }
    public void setTotalLicenses(int totalLicenses) { this.totalLicenses = totalLicenses; }
    public int getUsedLicenses() { return usedLicenses; }
    public void setUsedLicenses(int usedLicenses) { this.usedLicenses = usedLicenses; }
    public BigDecimal getCostPerLicense() { return costPerLicense; }
    public void setCostPerLicense(BigDecimal costPerLicense) { this.costPerLicense = costPerLicense; }
    public CurrencyCode getCurrency() { return currency; }
    public void setCurrency(CurrencyCode currency) { this.currency = currency; }
    public BillingFrequency getBillingCycle() { return billingCycle; }
    public void setBillingCycle(BillingFrequency billingCycle) { this.billingCycle = billingCycle; }
    public LocalDate getRenewalDate() { return renewalDate; }
    public void setRenewalDate(LocalDate renewalDate) { this.renewalDate = renewalDate; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getLogoColor() { return logoColor; }
    public void setLogoColor(String logoColor) { this.logoColor = logoColor; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}

