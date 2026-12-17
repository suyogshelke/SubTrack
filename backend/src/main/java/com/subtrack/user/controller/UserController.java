package com.subtrack.user.controller;

import com.subtrack.auth.UserPrincipal;
import com.subtrack.common.enums.CurrencyCode;
import com.subtrack.common.response.ApiResponse;
import com.subtrack.user.entity.SubscriptionPlan;
import com.subtrack.user.entity.UserPreference;
import com.subtrack.user.repository.SubscriptionPlanRepository;
import com.subtrack.user.repository.UserPreferenceRepository;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api/v1")
public class UserController {
    private final UserPreferenceRepository preferenceRepository;
    private final SubscriptionPlanRepository planRepository;

    public UserController(
            UserPreferenceRepository preferenceRepository,
            SubscriptionPlanRepository planRepository
    ) {
        this.preferenceRepository = preferenceRepository;
        this.planRepository = planRepository;
    }

    public record PreferenceUpdateRequest(
            String themeMode,
            String accentColor,
            String density,
            String animationIntensity,
            Boolean sidebarCollapsed,
            CurrencyCode displayCurrency
    ) {}

    @GetMapping("/users/preferences")
    public ApiResponse<UserPreference> getPreferences(@AuthenticationPrincipal UserPrincipal principal) {
        UserPreference pref = preferenceRepository.findById(principal.getUserId())
                .orElseGet(() -> {
                    UserPreference p = new UserPreference();
                    p.setUserId(principal.getUserId());
                    p.setUpdatedAt(Instant.now());
                    return preferenceRepository.save(p);
                });
        return ApiResponse.ok(pref);
    }

    @PutMapping("/users/preferences")
    public ApiResponse<UserPreference> updatePreferences(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody PreferenceUpdateRequest req
    ) {
        UserPreference pref = preferenceRepository.findById(principal.getUserId())
                .orElseGet(() -> {
                    UserPreference p = new UserPreference();
                    p.setUserId(principal.getUserId());
                    return p;
                });
        if (req.themeMode() != null) pref.setThemeMode(req.themeMode());
        if (req.accentColor() != null) pref.setAccentColor(req.accentColor());
        if (req.density() != null) pref.setDensity(req.density());
        if (req.animationIntensity() != null) pref.setAnimationIntensity(req.animationIntensity());
        if (req.sidebarCollapsed() != null) pref.setSidebarCollapsed(req.sidebarCollapsed());
        if (req.displayCurrency() != null) pref.setDisplayCurrency(req.displayCurrency());
        pref.setUpdatedAt(Instant.now());
        return ApiResponse.ok(preferenceRepository.save(pref));
    }

    @GetMapping("/billing/plans")
    public ApiResponse<List<SubscriptionPlan>> listPlans() {
        return ApiResponse.ok(planRepository.findAll());
    }
}

