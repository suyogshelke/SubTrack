package com.subtrack.user.entity;

import com.subtrack.common.enums.CurrencyCode;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "user_preferences")
public class UserPreference {
    @Id
    @Column(name = "user_id")
    private UUID userId;

    @Column(name = "theme_mode", nullable = false, length = 16)
    private String themeMode = "dark";

    @Column(name = "accent_color", nullable = false, length = 16)
    private String accentColor = "#9B8CFF";

    @Column(nullable = false, length = 20)
    private String density = "comfortable";

    @Column(name = "animation_intensity", nullable = false, length = 20)
    private String animationIntensity = "full";

    @Column(name = "sidebar_collapsed", nullable = false)
    private boolean sidebarCollapsed = false;

    @Enumerated(EnumType.STRING)
    @Column(name = "display_currency", nullable = false, columnDefinition = "CHAR(3)")
    private CurrencyCode displayCurrency = CurrencyCode.INR;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public UUID getUserId() { return userId; }
    public void setUserId(UUID userId) { this.userId = userId; }
    public String getThemeMode() { return themeMode; }
    public void setThemeMode(String themeMode) { this.themeMode = themeMode; }
    public String getAccentColor() { return accentColor; }
    public void setAccentColor(String accentColor) { this.accentColor = accentColor; }
    public String getDensity() { return density; }
    public void setDensity(String density) { this.density = density; }
    public String getAnimationIntensity() { return animationIntensity; }
    public void setAnimationIntensity(String animationIntensity) { this.animationIntensity = animationIntensity; }
    public boolean isSidebarCollapsed() { return sidebarCollapsed; }
    public void setSidebarCollapsed(boolean sidebarCollapsed) { this.sidebarCollapsed = sidebarCollapsed; }
    public CurrencyCode getDisplayCurrency() { return displayCurrency; }
    public void setDisplayCurrency(CurrencyCode displayCurrency) { this.displayCurrency = displayCurrency; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}

