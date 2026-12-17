package com.subtrack.analytics.service;

import com.subtrack.auth.UserPrincipal;
import com.subtrack.category.entity.Category;
import com.subtrack.category.repository.CategoryRepository;
import com.subtrack.common.enums.CapabilityGroup;
import com.subtrack.common.enums.CurrencyCode;
import com.subtrack.common.enums.SubscriptionStatus;
import com.subtrack.common.response.ApiResponse;
import com.subtrack.common.util.MoneyUtil;
import com.subtrack.subscription.entity.Subscription;
import com.subtrack.subscription.entity.SubscriptionPriceHistory;
import com.subtrack.subscription.repository.SubscriptionPriceHistoryRepository;
import com.subtrack.subscription.repository.SubscriptionRepository;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.*;

@Service
public class AnalyticsService {
    private final SubscriptionRepository subscriptionRepository;
    private final SubscriptionPriceHistoryRepository priceHistoryRepository;
    private final CategoryRepository categoryRepository;

    public AnalyticsService(
            SubscriptionRepository subscriptionRepository,
            SubscriptionPriceHistoryRepository priceHistoryRepository,
            CategoryRepository categoryRepository
    ) {
        this.subscriptionRepository = subscriptionRepository;
        this.priceHistoryRepository = priceHistoryRepository;
        this.categoryRepository = categoryRepository;
    }

    public record DuplicateGroupDto(
            CapabilityGroup capabilityGroup,
            List<String> subscriptionNames,
            BigDecimal annualSavings
    ) {}

    public record PriceAlertDto(
            UUID subscriptionId,
            String subscriptionName,
            BigDecimal percentIncrease,
            BigDecimal annualImpact
    ) {}

    public record OverviewDto(
            int activeCount,
            int trialCount,
            BigDecimal monthlySpend,
            BigDecimal annualSpend,
            BigDecimal potentialAnnualSavings,
            int healthScore,
            List<DuplicateGroupDto> duplicates,
            List<PriceAlertDto> priceIncreases
    ) {}

    public record CategorySpendDto(String name, String color, BigDecimal monthlyAmount, BigDecimal annualAmount) {}

    @Transactional(readOnly = true)
    public OverviewDto getPersonalOverview(UUID userId, CurrencyCode displayCurrency) {
        List<Subscription> subs = subscriptionRepository.findByUserIdOrderByNextBillingDateAsc(userId);
        List<Subscription> active = subs.stream().filter(s -> s.getStatus() == SubscriptionStatus.ACTIVE).toList();
        int trialCount = (int) subs.stream().filter(s -> s.getStatus() == SubscriptionStatus.TRIAL).count();

        BigDecimal monthlySpend = active.stream()
                .map(s -> MoneyUtil.toMonthlyEquivalent(
                        MoneyUtil.convert(s.getAmount(), s.getCurrency(), displayCurrency),
                        s.getBillingFrequency(),
                        s.getCustomIntervalDays()))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        monthlySpend = MoneyUtil.scale2(monthlySpend);
        BigDecimal annualSpend = MoneyUtil.scale2(monthlySpend.multiply(BigDecimal.valueOf(12)));

        List<DuplicateGroupDto> duplicates = detectDuplicates(subs, displayCurrency);
        List<PriceAlertDto> priceAlerts = detectPriceIncreases(subs, displayCurrency);

        BigDecimal dupSavings = duplicates.stream()
                .map(DuplicateGroupDto::annualSavings)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal trialSavings = subs.stream()
                .filter(s -> s.getStatus() == SubscriptionStatus.TRIAL)
                .map(s -> MoneyUtil.toAnnualEquivalent(
                        MoneyUtil.convert(s.getAmount(), s.getCurrency(), displayCurrency),
                        s.getBillingFrequency(),
                        s.getCustomIntervalDays()))
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .multiply(new BigDecimal("0.5"));

        BigDecimal potentialSavings = MoneyUtil.scale2(dupSavings.add(trialSavings));

        int score = 96;
        if (!duplicates.isEmpty()) score -= Math.min(20, duplicates.size() * 9);
        if (!priceAlerts.isEmpty()) score -= Math.min(15, priceAlerts.size() * 7);
        long urgentTrials = subs.stream()
                .filter(s -> s.getStatus() == SubscriptionStatus.TRIAL)
                .filter(s -> !s.getNextBillingDate().isAfter(LocalDate.now().plusDays(7)))
                .count();
        if (urgentTrials > 0) score -= (int) Math.min(14, urgentTrials * 7);
        if (!active.isEmpty() && active.stream().allMatch(Subscription::isReminderEnabled)) {
            score = Math.min(100, score + 4);
        }

        return new OverviewDto(
                active.size(), trialCount, monthlySpend, annualSpend,
                potentialSavings, Math.max(0, Math.min(100, score)), duplicates, priceAlerts
        );
    }

    @Transactional(readOnly = true)
    public List<CategorySpendDto> getCategoryBreakdown(UUID userId, CurrencyCode displayCurrency) {
        List<Subscription> active = subscriptionRepository.findByUserIdOrderByNextBillingDateAsc(userId)
                .stream().filter(s -> s.getStatus() == SubscriptionStatus.ACTIVE).toList();
        Map<UUID, BigDecimal> sums = new HashMap<>();
        for (Subscription s : active) {
            BigDecimal m = MoneyUtil.toMonthlyEquivalent(
                    MoneyUtil.convert(s.getAmount(), s.getCurrency(), displayCurrency),
                    s.getBillingFrequency(), s.getCustomIntervalDays());
            sums.merge(s.getCategoryId(), m, BigDecimal::add);
        }

        List<CategorySpendDto> result = new ArrayList<>();
        for (Category c : categoryRepository.findAll()) {
            BigDecimal m = sums.getOrDefault(c.getId(), BigDecimal.ZERO);
            if (m.compareTo(BigDecimal.ZERO) > 0) {
                BigDecimal scaled = MoneyUtil.scale2(m);
                result.add(new CategorySpendDto(c.getName(), c.getColor(), scaled, MoneyUtil.scale2(scaled.multiply(BigDecimal.valueOf(12)))));
            }
        }
        result.sort((a, b) -> b.monthlyAmount().compareTo(a.monthlyAmount()));
        return result;
    }

    private List<DuplicateGroupDto> detectDuplicates(List<Subscription> subs, CurrencyCode displayCurrency) {
        Map<CapabilityGroup, List<Subscription>> byCap = new EnumMap<>(CapabilityGroup.class);
        for (Subscription s : subs) {
            if ((s.getStatus() == SubscriptionStatus.ACTIVE || s.getStatus() == SubscriptionStatus.TRIAL)
                    && s.getCapabilityGroup() != CapabilityGroup.OTHER) {
                byCap.computeIfAbsent(s.getCapabilityGroup(), k -> new ArrayList<>()).add(s);
            }
        }
        List<DuplicateGroupDto> groups = new ArrayList<>();
        for (var entry : byCap.entrySet()) {
            if (entry.getValue().size() < 2) continue;
            List<Subscription> sorted = entry.getValue().stream()
                    .sorted((a, b) -> monthlyInDisplay(b, displayCurrency).compareTo(monthlyInDisplay(a, displayCurrency)))
                    .toList();
            BigDecimal redundantMonthly = sorted.stream().skip(1)
                    .map(s -> monthlyInDisplay(s, displayCurrency))
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            groups.add(new DuplicateGroupDto(
                    entry.getKey(),
                    sorted.stream().map(Subscription::getName).toList(),
                    MoneyUtil.scale2(redundantMonthly.multiply(BigDecimal.valueOf(12)))
            ));
        }
        return groups;
    }

    private List<PriceAlertDto> detectPriceIncreases(List<Subscription> subs, CurrencyCode displayCurrency) {
        List<UUID> ids = subs.stream().map(Subscription::getId).toList();
        if (ids.isEmpty()) return List.of();
        Map<UUID, SubscriptionPriceHistory> latestMap = new HashMap<>();
        priceHistoryRepository.findBySubscriptionIdInOrderByChangedAtDesc(ids)
                .forEach(h -> latestMap.putIfAbsent(h.getSubscriptionId(), h));

        List<PriceAlertDto> alerts = new ArrayList<>();
        for (Subscription s : subs) {
            if (s.getStatus() == SubscriptionStatus.CANCELLED || s.getStatus() == SubscriptionStatus.EXPIRED) continue;
            SubscriptionPriceHistory h = latestMap.get(s.getId());
            if (h == null || h.getNewAmount().compareTo(h.getPreviousAmount()) <= 0
                    || h.getPreviousAmount().compareTo(BigDecimal.ZERO) <= 0) continue;

            BigDecimal prevM = MoneyUtil.toMonthlyEquivalent(
                    MoneyUtil.convert(h.getPreviousAmount(), h.getCurrency(), displayCurrency),
                    s.getBillingFrequency(), s.getCustomIntervalDays());
            BigDecimal currM = MoneyUtil.toMonthlyEquivalent(
                    MoneyUtil.convert(h.getNewAmount(), h.getCurrency(), displayCurrency),
                    s.getBillingFrequency(), s.getCustomIntervalDays());
            BigDecimal pct = h.getNewAmount().subtract(h.getPreviousAmount())
                    .multiply(BigDecimal.valueOf(100))
                    .divide(h.getPreviousAmount(), 1, RoundingMode.HALF_UP);
            BigDecimal impact = MoneyUtil.scale2(currM.subtract(prevM).multiply(BigDecimal.valueOf(12)));
            alerts.add(new PriceAlertDto(s.getId(), s.getName(), pct, impact));
        }
        return alerts;
    }

    private BigDecimal monthlyInDisplay(Subscription s, CurrencyCode displayCurrency) {
        return MoneyUtil.toMonthlyEquivalent(
                MoneyUtil.convert(s.getAmount(), s.getCurrency(), displayCurrency),
                s.getBillingFrequency(), s.getCustomIntervalDays());
    }

    @RestController
    @RequestMapping("/api/v1/analytics")
    public static class AnalyticsController {
        private final AnalyticsService analyticsService;

        public AnalyticsController(AnalyticsService analyticsService) {
            this.analyticsService = analyticsService;
        }

        @GetMapping("/overview")
        public ApiResponse<OverviewDto> overview(
                @AuthenticationPrincipal UserPrincipal principal,
                @RequestParam(defaultValue = "INR") CurrencyCode currency
        ) {
            return ApiResponse.ok(analyticsService.getPersonalOverview(principal.getUserId(), currency));
        }

        @GetMapping("/categories")
        public ApiResponse<List<CategorySpendDto>> categories(
                @AuthenticationPrincipal UserPrincipal principal,
                @RequestParam(defaultValue = "INR") CurrencyCode currency
        ) {
            return ApiResponse.ok(analyticsService.getCategoryBreakdown(principal.getUserId(), currency));
        }
    }
}

