package com.subtrack.ai.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.subtrack.ai.service.GeminiClientService.GeminiAction;
import com.subtrack.ai.service.GeminiClientService.GeminiResult;
import com.subtrack.analytics.service.AnalyticsService;
import com.subtrack.auth.UserPrincipal;
import com.subtrack.common.enums.BillingFrequency;
import com.subtrack.common.enums.CapabilityGroup;
import com.subtrack.common.enums.CurrencyCode;
import com.subtrack.common.enums.SubscriptionStatus;
import com.subtrack.common.response.ApiResponse;
import com.subtrack.common.util.BillingDateUtil;
import com.subtrack.common.util.MoneyUtil;
import com.subtrack.contract.entity.Contract;
import com.subtrack.contract.repository.ContractRepository;
import com.subtrack.license.entity.BusinessLicense;
import com.subtrack.license.repository.BusinessLicenseRepository;
import com.subtrack.notification.entity.Notification;
import com.subtrack.notification.repository.NotificationRepository;
import com.subtrack.organization.service.OrganizationAuthorizationService;
import com.subtrack.subscription.dto.SubscriptionDtos.SubscriptionRequest;
import com.subtrack.subscription.entity.Subscription;
import com.subtrack.subscription.repository.SubscriptionRepository;
import com.subtrack.subscription.service.SubscriptionService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

@Service
public class AiQueryService {
    private static final String SYSTEM_PROMPT = """
            You are SubTrack Robo, the intelligent AI copilot inside SubTrack (Personal & Business Subscription Intelligence SaaS).
            You have full visibility into the user's real live database snapshot provided in the prompt and can trigger real dashboard actions.

            Rules:
            1. Ground every financial number strictly in the provided LIVE_CONTEXT JSON. Never invent prices, dates, counts, or subscriptions.
            2. Even if the user types short keywords, typos, greetings, or random project-related words (e.g. "analysis", "my subscriptions", "waste", "calendar", "dark", "business", "licenses", "vendors", "audit", "help", "savings", "usd"), understand intent and give a helpful, concise answer plus matching actions.
            3. Always return valid JSON matching this exact schema:
               {
                 "reply": "Concise helpful markdown-free answer (max 3 short sentences).",
                 "toolsInvoked": ["tool_name_1", "tool_name_2"],
                 "highlights": [{"label": "Metric", "value": "Value"}],
                 "followUps": ["Suggested next command 1", "Suggested next command 2"],
                 "actions": [
                   {
                     "type": "NAVIGATE | SWITCH_ENVIRONMENT | SET_THEME | SET_CURRENCY | OPEN_ADD_SUBSCRIPTION | CREATE_SUBSCRIPTION | PAUSE_SUBSCRIPTION | RESUME_SUBSCRIPTION | CANCEL_SUBSCRIPTION | MARK_NOTIFICATIONS_READ",
                     "label": "Human readable label",
                     "route": "/app/dashboard | /app/subscriptions | /app/calendar | /app/analytics | /app/reports | /app/settings | /app/assistant | /app/business/dashboard | /app/business/licenses | /app/business/employees | /app/business/vendors | /app/business/audit",
                     "environment": "PERSONAL | BUSINESS",
                     "theme": "dark | light",
                     "currency": "INR | USD | EUR | GBP",
                     "subscriptionName": "Service name for create/pause/resume/cancel",
                     "provider": "Provider name for create",
                     "amount": 649,
                     "billingFrequency": "WEEKLY | MONTHLY | QUARTERLY | HALF_YEARLY | YEARLY",
                     "categorySlug": "cat-entertainment | cat-music | cat-cloud | cat-design | cat-developer | cat-ai | cat-productivity | cat-fitness"
                   }
                 ]
               }
            4. Only emit CREATE_SUBSCRIPTION, PAUSE_SUBSCRIPTION, RESUME_SUBSCRIPTION, CANCEL_SUBSCRIPTION, or MARK_NOTIFICATIONS_READ when the user explicitly asks to add, pause, resume, cancel, or clear/read notifications. Otherwise use NAVIGATE / SWITCH_ENVIRONMENT / SET_THEME / SET_CURRENCY / OPEN_ADD_SUBSCRIPTION (or empty actions [] for pure Q&A).
            """;

    private final AnalyticsService analyticsService;
    private final SubscriptionRepository subscriptionRepository;
    private final SubscriptionService subscriptionService;
    private final BusinessLicenseRepository licenseRepository;
    private final ContractRepository contractRepository;
    private final NotificationRepository notificationRepository;
    private final OrganizationAuthorizationService authzService;
    private final GeminiClientService geminiClientService;
    private final ObjectMapper objectMapper;

    public AiQueryService(
            AnalyticsService analyticsService,
            SubscriptionRepository subscriptionRepository,
            SubscriptionService subscriptionService,
            BusinessLicenseRepository licenseRepository,
            ContractRepository contractRepository,
            NotificationRepository notificationRepository,
            OrganizationAuthorizationService authzService,
            GeminiClientService geminiClientService,
            ObjectMapper objectMapper
    ) {
        this.analyticsService = analyticsService;
        this.subscriptionRepository = subscriptionRepository;
        this.subscriptionService = subscriptionService;
        this.licenseRepository = licenseRepository;
        this.contractRepository = contractRepository;
        this.notificationRepository = notificationRepository;
        this.authzService = authzService;
        this.geminiClientService = geminiClientService;
        this.objectMapper = objectMapper;
    }

    public record AiChatRequest(
            @NotBlank String prompt,
            CurrencyCode currency,
            UUID organizationId,
            String currentRoute,
            String environment
    ) {
        public AiChatRequest(String prompt, CurrencyCode currency, UUID organizationId) {
            this(prompt, currency, organizationId, null, null);
        }
    }

    public record HighlightDto(String label, String value) {}

    public record AiActionDto(
            String type,
            String label,
            String route,
            String environment,
            String theme,
            String currency,
            String subscriptionName,
            String provider,
            BigDecimal amount,
            String billingFrequency,
            String categorySlug
    ) {}

    public record AiChatResponse(
            String content,
            List<String> toolsInvoked,
            List<HighlightDto> highlights,
            List<String> followUps,
            List<AiActionDto> actions,
            boolean stateMutated,
            String modelUsed
    ) {}

    public record AiStatusDto(boolean geminiConfigured, String model, String fallbackModel) {}

    public AiStatusDto getStatus() {
        return new AiStatusDto(
                geminiClientService.isConfigured(),
                geminiClientService.getPrimaryModel(),
                geminiClientService.getFallbackModel()
        );
    }

    @Transactional
    public AiChatResponse query(UUID userId, AiChatRequest req) {
        CurrencyCode cur = req.currency() != null ? req.currency() : CurrencyCode.INR;
        AnalyticsService.OverviewDto overview = analyticsService.getPersonalOverview(userId, cur);
        List<AnalyticsService.CategorySpendDto> categories = analyticsService.getCategoryBreakdown(userId, cur);
        List<Subscription> userSubs = subscriptionRepository.findByUserIdOrderByNextBillingDateAsc(userId);
        List<Notification> notifications = notificationRepository.findByUserIdOrderByCreatedAtDesc(userId);

        List<BusinessLicense> licenses = List.of();
        List<Contract> contracts = List.of();
        if (req.organizationId() != null) {
            authzService.requireMembership(req.organizationId(), userId);
            licenses = licenseRepository.findByOrganizationId(req.organizationId());
            contracts = contractRepository.findByOrganizationIdOrderByRenewalDateAsc(req.organizationId());
        }

        if (geminiClientService.isConfigured()) {
            String contextJson = buildContextSnapshot(req, cur, overview, categories, userSubs, notifications, licenses, contracts);
            String userPrompt = "LIVE_CONTEXT:\n" + contextJson + "\n\nUSER_COMMAND: " + req.prompt().trim();
            Optional<GeminiResult> geminiOpt = geminiClientService.generate(SYSTEM_PROMPT, userPrompt);
            if (geminiOpt.isPresent()) {
                return applyGeminiResult(userId, cur, userSubs, notifications, geminiOpt.get());
            }
        }

        return buildDeterministicReply(userId, req, cur, overview, categories, userSubs, notifications, licenses, contracts);
    }

    private AiChatResponse applyGeminiResult(
            UUID userId,
            CurrencyCode cur,
            List<Subscription> userSubs,
            List<Notification> notifications,
            GeminiResult res
    ) {
        List<String> tools = new ArrayList<>(res.toolsInvoked());
        if (tools.isEmpty()) tools.add("gemini_copilot");
        tools.add("gemini:" + res.modelUsed());

        List<AiActionDto> clientActions = new ArrayList<>();
        List<String> mutationNotes = new ArrayList<>();
        boolean mutated = false;

        for (GeminiAction act : res.actions()) {
            ExecutionOutcome outcome = executeAction(userId, cur, userSubs, notifications, act);
            if (outcome.mutated()) mutated = true;
            if (outcome.note() != null) mutationNotes.add(outcome.note());
            if (outcome.clientAction() != null) clientActions.add(outcome.clientAction());
        }

        String finalReply = res.reply();
        if (!mutationNotes.isEmpty()) {
            finalReply = finalReply + "\n" + String.join(" ", mutationNotes);
        }

        List<HighlightDto> highlights = res.highlights().stream()
                .map(h -> new HighlightDto(h.label(), h.value()))
                .toList();

        return new AiChatResponse(
                finalReply,
                tools,
                highlights,
                res.followUps(),
                clientActions,
                mutated,
                res.modelUsed()
        );
    }

    private record ExecutionOutcome(boolean mutated, String note, AiActionDto clientAction) {}

    private ExecutionOutcome executeAction(
            UUID userId,
            CurrencyCode cur,
            List<Subscription> userSubs,
            List<Notification> notifications,
            GeminiAction act
    ) {
        return switch (act.type()) {
            case "CREATE_SUBSCRIPTION" -> {
                if (act.subscriptionName() == null || act.amount() == null || act.amount().compareTo(BigDecimal.ZERO) <= 0) {
                    yield new ExecutionOutcome(false, null, new AiActionDto(
                            "OPEN_ADD_SUBSCRIPTION", "Open Add Subscription", "/app/subscriptions?add=1",
                            null, null, null, act.subscriptionName(), act.provider(), act.amount(), act.billingFrequency(), act.categorySlug()));
                }
                BillingFrequency freq = parseFrequency(act.billingFrequency());
                LocalDate start = LocalDate.now();
                LocalDate next = BillingDateUtil.advanceBillingDate(start, freq, null, start.getDayOfMonth());
                String catSlug = act.categorySlug() != null ? act.categorySlug() : "cat-productivity";
                CurrencyCode subCur = parseCurrency(act.currency(), cur);
                SubscriptionRequest req = new SubscriptionRequest(
                        act.subscriptionName(),
                        act.provider() != null ? act.provider() : act.subscriptionName(),
                        catSlug,
                        CapabilityGroup.OTHER,
                        act.amount(),
                        subCur,
                        freq,
                        null,
                        start,
                        next,
                        "Saved Card",
                        SubscriptionStatus.ACTIVE,
                        true,
                        3,
                        "Added via SubTrack AI Robo Assistant"
                );
                var created = subscriptionService.create(userId, req);
                yield new ExecutionOutcome(true,
                        "Created subscription \"" + created.name() + "\" (" + subCur + " " + created.amount() + ").",
                        new AiActionDto("NAVIGATE", "View in Subscriptions", "/app/subscriptions",
                                "PERSONAL", null, null, created.name(), null, null, null, null));
            }
            case "PAUSE_SUBSCRIPTION", "RESUME_SUBSCRIPTION", "CANCEL_SUBSCRIPTION" -> {
                Optional<Subscription> match = findMatchingSubscription(userSubs, act.subscriptionName());
                if (match.isEmpty()) {
                    yield new ExecutionOutcome(false,
                            "Could not find a matching subscription for \"" + Objects.toString(act.subscriptionName(), "") + "\".",
                            new AiActionDto("NAVIGATE", "Open Subscriptions", "/app/subscriptions",
                                    "PERSONAL", null, null, null, null, null, null, null));
                }
                SubscriptionStatus targetStatus = switch (act.type()) {
                    case "PAUSE_SUBSCRIPTION" -> SubscriptionStatus.PAUSED;
                    case "RESUME_SUBSCRIPTION" -> SubscriptionStatus.ACTIVE;
                    default -> SubscriptionStatus.CANCELLED;
                };
                var updated = subscriptionService.updateStatus(userId, match.get().getId(), targetStatus);
                yield new ExecutionOutcome(true,
                        "Updated \"" + updated.name() + "\" status to " + targetStatus + ".",
                        new AiActionDto("NAVIGATE", "View Subscriptions", "/app/subscriptions",
                                "PERSONAL", null, null, updated.name(), null, null, null, null));
            }
            case "MARK_NOTIFICATIONS_READ" -> {
                notifications.forEach(n -> n.setRead(true));
                notificationRepository.saveAll(notifications);
                yield new ExecutionOutcome(true, "Marked all notifications as read.", null);
            }
            default -> new ExecutionOutcome(false, null, new AiActionDto(
                    act.type(), act.label(), act.route(), act.environment(), act.theme(), act.currency(),
                    act.subscriptionName(), act.provider(), act.amount(), act.billingFrequency(), act.categorySlug()
            ));
        };
    }

    private AiChatResponse buildDeterministicReply(
            UUID userId,
            AiChatRequest req,
            CurrencyCode cur,
            AnalyticsService.OverviewDto overview,
            List<AnalyticsService.CategorySpendDto> categories,
            List<Subscription> userSubs,
            List<Notification> notifications,
            List<BusinessLicense> licenses,
            List<Contract> contracts
    ) {
        String q = req.prompt().toLowerCase(Locale.ROOT).trim();

        if (q.contains("mark") && q.contains("read")) {
            notifications.forEach(n -> n.setRead(true));
            notificationRepository.saveAll(notifications);
            return new AiChatResponse(
                    "Marked all notifications as read.",
                    List.of("mark_notifications_read"),
                    List.of(new HighlightDto("Unread", "0")),
                    List.of("Show my subscriptions", "Show spending analysis"),
                    List.of(),
                    true,
                    "deterministic"
            );
        }

        if (q.contains("dark") || q.contains("light")) {
            String targetTheme = q.contains("light") ? "light" : "dark";
            return new AiChatResponse(
                    "Switched SubTrack appearance to " + targetTheme + " mode.",
                    List.of("set_theme"),
                    List.of(new HighlightDto("Theme", targetTheme)),
                    List.of("Open settings", "Show my dashboard"),
                    List.of(new AiActionDto("SET_THEME", "Switch to " + targetTheme + " mode", null, null, targetTheme, null, null, null, null, null, null)),
                    false,
                    "deterministic"
            );
        }

        if (q.contains("usd") || q.contains("eur") || q.contains("gbp") || q.contains("inr")) {
            String targetCur = q.contains("usd") ? "USD" : q.contains("eur") ? "EUR" : q.contains("gbp") ? "GBP" : "INR";
            return new AiChatResponse(
                    "Switched display currency lens to " + targetCur + ".",
                    List.of("set_currency"),
                    List.of(new HighlightDto("Currency", targetCur)),
                    List.of("Show spending analysis", "My subscriptions"),
                    List.of(new AiActionDto("SET_CURRENCY", "Display in " + targetCur, null, null, null, targetCur, null, null, null, null, null)),
                    false,
                    "deterministic"
            );
        }

        if (q.contains("add subscription") || q.startsWith("add ")) {
            return new AiChatResponse(
                    "Opening the Add Subscription dialog so you can save a new plan.",
                    List.of("open_add_subscription"),
                    List.of(new HighlightDto("Current Active", String.valueOf(overview.activeCount()))),
                    List.of("My subscriptions", "Show spending analysis"),
                    List.of(new AiActionDto("OPEN_ADD_SUBSCRIPTION", "Open Add Subscription", "/app/subscriptions?add=1", "PERSONAL", null, null, null, null, null, null, null)),
                    false,
                    "deterministic"
            );
        }

        if (req.organizationId() != null &&
                (q.contains("license") || q.contains("seat") || q.contains("unused") || q.contains("contract") || q.contains("business") || q.contains("audit") || q.contains("employee") || q.contains("vendor"))) {
            int totalSeats = licenses.stream().mapToInt(BusinessLicense::getTotalLicenses).sum();
            int usedSeats = licenses.stream().mapToInt(BusinessLicense::getUsedLicenses).sum();
            int unusedSeats = Math.max(0, totalSeats - usedSeats);
            BigDecimal monthlyWaste = licenses.stream()
                    .map(l -> MoneyUtil.toMonthlyEquivalent(
                                    MoneyUtil.convert(l.getCostPerLicense(), l.getCurrency(), cur),
                                    l.getBillingCycle(), null)
                            .multiply(BigDecimal.valueOf(Math.max(0, l.getTotalLicenses() - l.getUsedLicenses()))))
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            String route = q.contains("audit") ? "/app/business/audit"
                    : q.contains("employee") || q.contains("dept") ? "/app/business/employees"
                    : q.contains("contract") || q.contains("vendor") ? "/app/business/vendors"
                    : q.contains("license") || q.contains("seat") ? "/app/business/licenses"
                    : "/app/business/dashboard";

            if (q.contains("contract") || q.contains("vendor")) {
                List<Contract> pending = contracts.stream().filter(c -> !c.getApprovalStatus().name().equals("APPROVED")).toList();
                return new AiChatResponse(
                        "There are " + pending.size() + " contract(s) pending renewal approval or renegotiation.",
                        List.of("get_pending_contract_approvals", "navigate_business_vendors"),
                        List.of(new HighlightDto("Pending Contracts", String.valueOf(pending.size()))),
                        List.of("Open SaaS licenses", "Show audit logs"),
                        List.of(new AiActionDto("NAVIGATE", "Open Vendors & Renewals", route, "BUSINESS", null, null, null, null, null, null, null)),
                        false,
                        "deterministic"
                );
            }

            return new AiChatResponse(
                    "Your organization has " + unusedSeats + " unused SaaS seats out of " + totalSeats
                            + " total seats (" + cur + " " + MoneyUtil.scale2(monthlyWaste) + "/mo recoverable waste).",
                    List.of("get_business_license_waste", "navigate_business"),
                    List.of(
                            new HighlightDto("Unused Seats", unusedSeats + " / " + totalSeats),
                            new HighlightDto("Monthly Waste", cur + " " + MoneyUtil.scale2(monthlyWaste))
                    ),
                    List.of("Open vendor approvals", "Switch to Personal"),
                    List.of(new AiActionDto("NAVIGATE", "Open Business View", route, "BUSINESS", null, null, null, null, null, null, null)),
                    false,
                    "deterministic"
            );
        }

        if (q.contains("analysis") || q.contains("analytics") || q.contains("intelligence") || q.contains("forecast") || q.contains("trend")) {
            String topCat = categories.isEmpty() ? "None yet" : categories.getFirst().name() + " (" + cur + " " + categories.getFirst().monthlyAmount() + "/mo)";
            return new AiChatResponse(
                    "Opening Spending Intelligence. Monthly run-rate is " + cur + " " + overview.monthlySpend()
                            + ", projected annual is " + cur + " " + overview.annualSpend() + ", and top category is " + topCat + ".",
                    List.of("get_spending_summary", "get_category_breakdown", "navigate_analytics"),
                    List.of(
                            new HighlightDto("Monthly Spend", cur + " " + overview.monthlySpend()),
                            new HighlightDto("Top Category", topCat),
                            new HighlightDto("Health Score", overview.healthScore() + "/100")
                    ),
                    List.of("Show my subscriptions", "What are my upcoming payments?"),
                    List.of(new AiActionDto("NAVIGATE", "Open Spending Intelligence", "/app/analytics", "PERSONAL", null, null, null, null, null, null, null)),
                    false,
                    "deterministic"
            );
        }

        if (q.contains("subscription") || q.contains("plans") || q.contains("list")) {
            String preview = userSubs.isEmpty()
                    ? "You have 0 subscriptions added yet."
                    : "Your tracked subscriptions (" + userSubs.size() + "): "
                            + userSubs.stream().limit(4).map(s -> s.getName() + " (" + s.getCurrency() + " " + s.getAmount() + ")").reduce((a, b) -> a + ", " + b).orElse("");
            return new AiChatResponse(
                    preview,
                    List.of("list_subscriptions", "navigate_subscriptions"),
                    List.of(
                            new HighlightDto("Active", String.valueOf(overview.activeCount())),
                            new HighlightDto("Trials", String.valueOf(overview.trialCount()))
                    ),
                    List.of("Add subscription", "Show renewal calendar"),
                    List.of(new AiActionDto("NAVIGATE", "Open Subscriptions", "/app/subscriptions", "PERSONAL", null, null, null, null, null, null, null)),
                    false,
                    "deterministic"
            );
        }

        if (q.contains("calendar") || q.contains("upcoming") || q.contains("due") || q.contains("next") || q.contains("renewal")) {
            LocalDate today = LocalDate.now();
            List<Subscription> dueSoon = userSubs.stream()
                    .filter(s -> s.getStatus() == SubscriptionStatus.ACTIVE || s.getStatus() == SubscriptionStatus.TRIAL)
                    .filter(s -> !s.getNextBillingDate().isBefore(today) && !s.getNextBillingDate().isAfter(today.plusDays(14)))
                    .toList();
            return new AiChatResponse(
                    "You have " + dueSoon.size() + " payment(s) scheduled in the next 14 days.",
                    List.of("get_upcoming_renewals", "navigate_calendar"),
                    dueSoon.stream().limit(3)
                            .map(s -> new HighlightDto(s.getName(), s.getNextBillingDate().toString()))
                            .toList(),
                    List.of("Open Spending Intelligence", "How much can I save?"),
                    List.of(new AiActionDto("NAVIGATE", "Open Renewal Calendar", "/app/calendar", "PERSONAL", null, null, null, null, null, null, null)),
                    false,
                    "deterministic"
            );
        }

        if (q.contains("report") || q.contains("export") || q.contains("pdf") || q.contains("csv") || q.contains("excel")) {
            return new AiChatResponse(
                    "Opening Reports & Exports where you can download CSV, Excel, or PDF statements.",
                    List.of("navigate_reports"),
                    List.of(new HighlightDto("Annual Spend", cur + " " + overview.annualSpend())),
                    List.of("Show spending analysis", "My subscriptions"),
                    List.of(new AiActionDto("NAVIGATE", "Open Reports", "/app/reports", null, null, null, null, null, null, null, null)),
                    false,
                    "deterministic"
            );
        }

        if (q.contains("setting") || q.contains("theme") || q.contains("profile")) {
            return new AiChatResponse(
                    "Opening Settings & Theme Studio where you can customize accent colors, density, and currency.",
                    List.of("navigate_settings"),
                    List.of(new HighlightDto("Currency", cur.name())),
                    List.of("Switch to light mode", "Open Overview"),
                    List.of(new AiActionDto("NAVIGATE", "Open Settings", "/app/settings", null, null, null, null, null, null, null, null)),
                    false,
                    "deterministic"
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
                    ),
                    List.of("Show spending analysis", "My subscriptions"),
                    List.of(new AiActionDto("NAVIGATE", "Open Spending Intelligence", "/app/analytics", "PERSONAL", null, null, null, null, null, null, null)),
                    false,
                    "deterministic"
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
                ),
                List.of("Show analysis", "My subscriptions", "Switch to Business"),
                List.of(),
                false,
                "deterministic"
        );
    }

    private String buildContextSnapshot(
            AiChatRequest req,
            CurrencyCode cur,
            AnalyticsService.OverviewDto overview,
            List<AnalyticsService.CategorySpendDto> categories,
            List<Subscription> subs,
            List<Notification> notifications,
            List<BusinessLicense> licenses,
            List<Contract> contracts
    ) {
        Map<String, Object> ctx = new LinkedHashMap<>();
        ctx.put("today", LocalDate.now().toString());
        ctx.put("currentRoute", Objects.toString(req.currentRoute(), "/app/dashboard"));
        ctx.put("environment", Objects.toString(req.environment(), "PERSONAL"));
        ctx.put("displayCurrency", cur.name());
        ctx.put("personalOverview", Map.of(
                "activeCount", overview.activeCount(),
                "trialCount", overview.trialCount(),
                "monthlySpend", overview.monthlySpend(),
                "annualSpend", overview.annualSpend(),
                "potentialAnnualSavings", overview.potentialAnnualSavings(),
                "healthScore", overview.healthScore(),
                "duplicateGroups", overview.duplicates().size(),
                "priceAlerts", overview.priceIncreases().size()
        ));
        ctx.put("categoryBreakdown", categories);
        ctx.put("subscriptions", subs.stream().limit(25).map(s -> Map.of(
                "name", s.getName(),
                "provider", s.getProvider(),
                "amount", s.getAmount(),
                "currency", s.getCurrency().name(),
                "billingFrequency", s.getBillingFrequency().name(),
                "nextBillingDate", s.getNextBillingDate().toString(),
                "status", s.getStatus().name()
        )).toList());
        ctx.put("unreadNotifications", notifications.stream().filter(n -> !n.isRead()).count());

        if (!licenses.isEmpty() || !contracts.isEmpty()) {
            ctx.put("businessLicenses", licenses.stream().limit(15).map(l -> Map.of(
                    "softwareName", l.getSoftwareName(),
                    "totalLicenses", l.getTotalLicenses(),
                    "usedLicenses", l.getUsedLicenses(),
                    "costPerLicense", l.getCostPerLicense(),
                    "currency", l.getCurrency().name()
            )).toList());
            ctx.put("vendorContracts", contracts.stream().limit(10).map(c -> Map.of(
                    "contractName", c.getContractName(),
                    "vendorName", c.getVendorName(),
                    "approvalStatus", c.getApprovalStatus().name(),
                    "renewalDate", c.getRenewalDate().toString()
            )).toList());
        }

        try {
            return objectMapper.writeValueAsString(ctx);
        } catch (JsonProcessingException e) {
            return "{}";
        }
    }

    private static Optional<Subscription> findMatchingSubscription(List<Subscription> subs, String query) {
        if (query == null || query.isBlank()) return Optional.empty();
        String needle = query.trim().toLowerCase(Locale.ROOT);
        return subs.stream()
                .filter(s -> s.getName().toLowerCase(Locale.ROOT).contains(needle)
                        || s.getProvider().toLowerCase(Locale.ROOT).contains(needle))
                .findFirst();
    }

    private static BillingFrequency parseFrequency(String raw) {
        if (raw == null) return BillingFrequency.MONTHLY;
        try {
            return BillingFrequency.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ignored) {
            return BillingFrequency.MONTHLY;
        }
    }

    private static CurrencyCode parseCurrency(String raw, CurrencyCode fallback) {
        if (raw == null) return fallback;
        try {
            return CurrencyCode.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ignored) {
            return fallback;
        }
    }

    @RestController
    @RequestMapping("/api/v1/ai")
    public static class AiController {
        private final AiQueryService aiQueryService;

        public AiController(AiQueryService aiQueryService) {
            this.aiQueryService = aiQueryService;
        }

        @GetMapping("/status")
        public ApiResponse<AiStatusDto> status() {
            return ApiResponse.ok(aiQueryService.getStatus());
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
