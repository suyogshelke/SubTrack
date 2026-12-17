package com.subtrack.user.entity;

import com.subtrack.common.enums.CurrencyCode;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(name = "subscription_plans")
public class SubscriptionPlan {
    @Id
    private UUID id;

    @Column(nullable = false, unique = true, length = 40)
    private String code;

    @Column(nullable = false, length = 80)
    private String name;

    @Column(name = "monthly_price", nullable = false, precision = 19, scale = 4)
    private BigDecimal monthlyPrice;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, columnDefinition = "CHAR(3)")
    private CurrencyCode currency;

    @Column(name = "max_subscriptions")
    private Integer maxSubscriptions;

    @Column(name = "includes_ai", nullable = false)
    private boolean includesAi;

    @Column(name = "includes_business", nullable = false)
    private boolean includesBusiness;

    public UUID getId() { return id; }
    public String getCode() { return code; }
    public String getName() { return name; }
    public BigDecimal getMonthlyPrice() { return monthlyPrice; }
    public CurrencyCode getCurrency() { return currency; }
    public Integer getMaxSubscriptions() { return maxSubscriptions; }
    public boolean isIncludesAi() { return includesAi; }
    public boolean isIncludesBusiness() { return includesBusiness; }
}

