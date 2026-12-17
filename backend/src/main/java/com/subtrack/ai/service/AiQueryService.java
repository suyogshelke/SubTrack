package com.subtrack.ai.service;

import com.subtrack.analytics.service.AnalyticsService;
import com.subtrack.auth.UserPrincipal;
import com.subtrack.common.enums.CurrencyCode;
import com.subtrack.common.enums.SubscriptionStatus;
import com.subtrack.common.response.ApiResponse;
import com.subtrack.common.util.MoneyUtil;
import com.subtrack.contract.entity.Contract;
import com.subtrack.contract.repository.ContractRepository;
import com.subtrack.license.entity.BusinessLicense;
import com.subtrack.license.repository.BusinessLicenseRepository;
import com.subtrack.organization.service.OrganizationAuthorizationService;
import com.subtrack.subscription.entity.Subscription;
import com.subtrack.subscription.repository.SubscriptionRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class AiQueryService {
    private final AnalyticsService analyticsService;
    private final SubscriptionRepository subscriptionRepository;
    private final BusinessLicenseRepository licenseRepository;
    private final ContractRepository contractRepository;
    private final OrganizationAuthorizationService authzService;

    public AiQueryService(
            AnalyticsService analyticsService,
            SubscriptionRepository subscriptionRepository,
            BusinessLicenseRepository licenseRepository,
            ContractRepository contractRepository,
            OrganizationAuthorizationService authzService
    ) {
        this.analyticsService = analyticsService;
        this.subscriptionRepository = subscriptionRepository;
        this.licenseRepository = licenseRepository;
        this.contractRepository = contractRepository;
        this.authzService = authzService;
    }

    public record AiChatRequest(@NotBlank String prompt, CurrencyCode currency, UUID organizationId) {}
    public record HighlightDto(String label, String value) {}
    public record AiChatResponse(String content, List<String> toolsInvoked, List<HighlightDto> highlights) {}

    @Transactional(readOnly = true)
    public AiChatResponse query(UUID userId, AiChatRequest req) {
        CurrencyCode cur = req.currency() != null ? req.currency() : CurrencyCode.INR;
        String q = req.prompt().toLowerCase(Locale.ROOT);

        if (req.organizationId() != null &&
                (q.contains("license") || q.contains("seat") || q.contains("unused") || q.contains("contract"))) {
            authzService.requireMembership(req.organizationId(), userId);
            List<BusinessLicense> licenses = licenseRepository.findByOrganizationId(req.organizationId());
            int totalSeats = licenses.stream().mapToInt(BusinessLicense::getTotalLicenses).sum();
            int usedSeats = licenses.stream().mapToInt(BusinessLicense::getUsedLicenses).sum();
            int unusedSeats = Math.max(0, totalSeats - usedSeats);
            BigDecimal monthlyWaste = licenses.stream()
                    .map(l -> MoneyUtil.toMonthlyEquivalent(
                                    MoneyUtil.convert(l.getCostPerLicense(), l.getCurrency(), cur),
                                    l.getBillingCycle(), null)
                            .multiply(BigDecimal.valueOf(Math.max(0, l.getTotalLicenses() - l.getUsedLicenses()))))
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            if (q.contains("contract")) {
                List<Contract> pending = contractRepository.findByOrganizationIdOrderByRenewalDateAsc(req.organizationId())
                        .stream().filter(c -> !c.getApprovalStatus().name().equals("APPROVED")).toList();
                return new AiChatResponse(
                        "There are " + pending.size() + " contract(s) pending renewal approval or renegotiation.",
                        List.of("get_pending_contract_approvals"),
                        List.of(new HighlightDto("Pending Contracts", String.valueOf(pending.size())))
                );
            }

            return new AiChatResponse(
                    "Your organization has " + unusedSeats + " unused SaaS seats out of " + totalSeats
                            + " total seats (" + cur + " " + MoneyUtil.scale2(monthlyWaste) + "/mo recoverable waste).",
                    List.of("get_business_license_waste"),
                    List.of(
                            new HighlightDto("Unused Seats", unusedSeats + " / " + totalSeats),
                            new HighlightDto("Monthly Waste", cur + " " + MoneyUtil.scale2(monthlyWaste))
                    )
            );
        }

        AnalyticsService.OverviewDto overview = analyticsService.getPersonalOverview(userId, cur);

        if (q.contains("upcoming") || q.contains("due") || q.contains("next")) {
            LocalDate today = LocalDate.now();
            List<Subscription> dueSoon = subscriptionRepository.findByUserIdOrderByNextBillingDateAsc(userId)
                    .stream()
                    .filter(s -> s.getStatus() == SubscriptionStatus.ACTIVE || s.getStatus() == SubscriptionStatus.TRIAL)
                    .filter(s -> !s.getNextBillingDate().isBefore(today) && !s.getNextBillingDate().isAfter(today.plusDays(14)))
                    .toList();
            return new AiChatResponse(
                    "You have " + dueSoon.size() + " payment(s) scheduled in the next 14 days.",
                    List.of("get_upcoming_renewals"),
                    dueSoon.stream().limit(3)
                            .map(s -> new HighlightDto(s.getName(), s.getNextBillingDate().toString()))
                            .toList()
            );
        }

        if (q.contains("save") || q.contains("cancel") || q.contains("waste") || q.contains("duplicate")) {
            return new AiChatResponse(
                    "Verified potential annual savings: " + cur + " " + overview.potentialAnnualSavings()
                            + "/year across " + overview.duplicates().size() + " overlapping capability group(s).",
                    List.of("detect_overlapping_services", "calculate_savings_opportunities"),
                    List.of(
                            new HighlightDto("Potential Annual Savings", cur + " " + overview.potentialAnnualSavings()),
                            new HighlightDto("Health Score", overview.healthScore() + "/100")
                    )
            );
        }

        return new AiChatResponse(
                "You currently have " + overview.activeCount() + " active subscriptions costing "
                        + cur + " " + overview.monthlySpend() + "/month (" + cur + " " + overview.annualSpend()
                        + "/year projected). Subscription Health Score: " + overview.healthScore() + "/100.",
                List.of("get_spending_summary", "compute_health_score"),
                List.of(
                        new HighlightDto("Monthly Spend", cur + " " + overview.monthlySpend()),
                        new HighlightDto("Annual Spend", cur + " " + overview.annualSpend()),
                        new HighlightDto("Health Score", overview.healthScore() + "/100")
                )
        );
    }

    @RestController
    @RequestMapping("/api/v1/ai")
    public static class AiController {
        private final AiQueryService aiQueryService;

        public AiController(AiQueryService aiQueryService) {
            this.aiQueryService = aiQueryService;
        }

        @PostMapping("/chat")
        public ApiResponse<AiChatResponse> chat(
                @AuthenticationPrincipal UserPrincipal principal,
                @Valid @RequestBody AiChatRequest req
        ) {
            return ApiResponse.ok(aiQueryService.query(principal.getUserId(), req));
        }
    }
}

