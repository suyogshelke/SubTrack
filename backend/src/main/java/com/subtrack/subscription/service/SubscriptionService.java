package com.subtrack.subscription.service;

import com.subtrack.category.entity.Category;
import com.subtrack.category.repository.CategoryRepository;
import com.subtrack.common.enums.BillingFrequency;
import com.subtrack.common.enums.SubscriptionStatus;
import com.subtrack.common.exception.AppException;
import com.subtrack.common.util.BillingDateUtil;
import com.subtrack.discovery.service.DiscoveryService;
import com.subtrack.subscription.dto.SubscriptionDtos.*;
import com.subtrack.subscription.entity.Subscription;
import com.subtrack.subscription.entity.SubscriptionPriceHistory;
import com.subtrack.subscription.repository.SubscriptionPriceHistoryRepository;
import com.subtrack.subscription.repository.SubscriptionRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

@Service
public class SubscriptionService {
    private static final String[] PALETTE = {"#9B8CFF", "#55D6BE", "#39D98A", "#FFB86B", "#38BDF8", "#FF6B81"};

    private final SubscriptionRepository subscriptionRepository;
    private final SubscriptionPriceHistoryRepository priceHistoryRepository;
    private final CategoryRepository categoryRepository;

    public SubscriptionService(
            SubscriptionRepository subscriptionRepository,
            SubscriptionPriceHistoryRepository priceHistoryRepository,
            CategoryRepository categoryRepository
    ) {
        this.subscriptionRepository = subscriptionRepository;
        this.priceHistoryRepository = priceHistoryRepository;
        this.categoryRepository = categoryRepository;
    }

    @Transactional(readOnly = true)
    public List<SubscriptionResponse> listUserSubscriptions(UUID userId) {
        List<Subscription> subs = subscriptionRepository.findByUserIdOrderByNextBillingDateAsc(userId);
        if (subs.isEmpty()) return List.of();

        Map<UUID, Category> catById = new HashMap<>();
        categoryRepository.findAll().forEach(c -> catById.put(c.getId(), c));

        List<UUID> ids = subs.stream().map(Subscription::getId).toList();
        Map<UUID, List<PriceHistoryDto>> histMap = new HashMap<>();
        priceHistoryRepository.findBySubscriptionIdInOrderByChangedAtDesc(ids).forEach(h ->
                histMap.computeIfAbsent(h.getSubscriptionId(), k -> new ArrayList<>())
                        .add(new PriceHistoryDto(h.getId(), h.getPreviousAmount(), h.getNewAmount(),
                                h.getCurrency(), h.getChangedAt(), h.getSource()))
        );

        return subs.stream().map(s -> toResponse(s, catById, histMap.getOrDefault(s.getId(), List.of()))).toList();
    }

    @Transactional
    public SubscriptionResponse create(UUID userId, SubscriptionRequest req) {
        validateCustomCycle(req);
        Category category = resolveCategory(req.categoryId());
        Instant now = Instant.now();

        Subscription s = new Subscription();
        s.setId(UUID.randomUUID());
        s.setUserId(userId);
        s.setCategoryId(category.getId());
        s.setCapabilityGroup(req.capabilityGroup());
        s.setName(req.name().trim());
        s.setProvider(req.provider().trim());
        s.setAmount(req.amount());
        s.setCurrency(req.currency());
        s.setBillingFrequency(req.billingFrequency());
        s.setCustomIntervalDays(req.customIntervalDays());
        s.setStartDate(req.startDate());
        s.setNextBillingDate(req.nextBillingDate());
        s.setPaymentMethodLabel(req.paymentMethodLabel().trim());
        s.setStatus(req.status());
        s.setReminderEnabled(req.reminderEnabled());
        s.setReminderDaysBefore(req.reminderDaysBefore());
        s.setNotes(req.notes());
        s.setLinkedEmail(normalizeEmail(req.linkedEmail()));
        s.setLinkedPhone(DiscoveryService.normalizeMobileOrNull(req.linkedPhone()));
        s.setLogoColor(PALETTE[Math.abs(req.name().length()) % PALETTE.length]);
        s.setLogoBadge(makeBadge(req.name()));
        s.setCreatedAt(now);
        s.setUpdatedAt(now);

        subscriptionRepository.save(s);
        return toResponse(s, Map.of(category.getId(), category), List.of());
    }

    @Transactional
    public SubscriptionResponse update(UUID userId, UUID subId, SubscriptionRequest req) {
        validateCustomCycle(req);
        Subscription s = subscriptionRepository.findByIdAndUserId(subId, userId)
                .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "SUBSCRIPTION_NOT_FOUND", "Subscription not found."));
        Category category = resolveCategory(req.categoryId());
        Instant now = Instant.now();

        if (s.getAmount().compareTo(req.amount()) != 0) {
            SubscriptionPriceHistory hist = new SubscriptionPriceHistory();
            hist.setId(UUID.randomUUID());
            hist.setSubscriptionId(s.getId());
            hist.setPreviousAmount(s.getAmount());
            hist.setNewAmount(req.amount());
            hist.setCurrency(req.currency());
            hist.setChangedAt(now);
            hist.setSource("USER_EDIT");
            priceHistoryRepository.save(hist);
        }

        s.setCategoryId(category.getId());
        s.setCapabilityGroup(req.capabilityGroup());
        s.setName(req.name().trim());
        s.setProvider(req.provider().trim());
        s.setAmount(req.amount());
        s.setCurrency(req.currency());
        s.setBillingFrequency(req.billingFrequency());
        s.setCustomIntervalDays(req.customIntervalDays());
        s.setStartDate(req.startDate());
        s.setNextBillingDate(req.nextBillingDate());
        s.setPaymentMethodLabel(req.paymentMethodLabel().trim());
        s.setStatus(req.status());
        s.setReminderEnabled(req.reminderEnabled());
        s.setReminderDaysBefore(req.reminderDaysBefore());
        s.setNotes(req.notes());
        s.setLinkedEmail(normalizeEmail(req.linkedEmail()));
        s.setLinkedPhone(DiscoveryService.normalizeMobileOrNull(req.linkedPhone()));
        s.setUpdatedAt(now);
        subscriptionRepository.save(s);

        List<PriceHistoryDto> history = priceHistoryRepository.findBySubscriptionIdOrderByChangedAtDesc(s.getId())
                .stream()
                .map(h -> new PriceHistoryDto(h.getId(), h.getPreviousAmount(), h.getNewAmount(),
                        h.getCurrency(), h.getChangedAt(), h.getSource()))
                .toList();

        return toResponse(s, Map.of(category.getId(), category), history);
    }

    @Transactional
    public SubscriptionResponse updateStatus(UUID userId, UUID subId, SubscriptionStatus nextStatus) {
        Subscription s = subscriptionRepository.findByIdAndUserId(subId, userId)
                .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "SUBSCRIPTION_NOT_FOUND", "Subscription not found."));
        s.setStatus(nextStatus);
        if (nextStatus == SubscriptionStatus.ACTIVE && s.getNextBillingDate().isBefore(LocalDate.now())) {
            LocalDate cursor = s.getNextBillingDate();
            int anchor = s.getStartDate().getDayOfMonth();
            while (cursor.isBefore(LocalDate.now())) {
                cursor = BillingDateUtil.advanceBillingDate(cursor, s.getBillingFrequency(), s.getCustomIntervalDays(), anchor);
            }
            s.setNextBillingDate(cursor);
        }
        s.setUpdatedAt(Instant.now());
        subscriptionRepository.save(s);

        Map<UUID, Category> catById = new HashMap<>();
        categoryRepository.findById(s.getCategoryId()).ifPresent(c -> catById.put(c.getId(), c));
        return toResponse(s, catById, List.of());
    }

    @Transactional
    public void delete(UUID userId, UUID subId) {
        Subscription s = subscriptionRepository.findByIdAndUserId(subId, userId)
                .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "SUBSCRIPTION_NOT_FOUND", "Subscription not found."));
        subscriptionRepository.delete(s);
    }

    private Category resolveCategory(String rawCategoryId) {
        try {
            UUID uuid = UUID.fromString(rawCategoryId);
            return categoryRepository.findById(uuid)
                    .orElseThrow(() -> new AppException(HttpStatus.BAD_REQUEST, "CATEGORY_NOT_FOUND", "Category not found."));
        } catch (IllegalArgumentException ignored) {
            return categoryRepository.findBySlug(rawCategoryId)
                    .orElseGet(() -> categoryRepository.findAll().getFirst());
        }
    }

    private void validateCustomCycle(SubscriptionRequest req) {
        if (req.billingFrequency() == BillingFrequency.CUSTOM &&
                (req.customIntervalDays() == null || req.customIntervalDays() < 1)) {
            throw new AppException(HttpStatus.BAD_REQUEST, "INVALID_CUSTOM_INTERVAL", "Custom billing frequency requires interval days >= 1.");
        }
    }

    private static String makeBadge(String name) {
        String[] words = name.trim().split("\\s+");
        if (words.length >= 2) {
            return ("" + words[0].charAt(0) + words[1].charAt(0)).toUpperCase();
        }
        return name.trim().substring(0, Math.min(2, name.trim().length())).toUpperCase();
    }

    private static String normalizeEmail(String email) {
        if (email == null || email.isBlank()) return null;
        return email.trim().toLowerCase(java.util.Locale.ROOT);
    }

    private SubscriptionResponse toResponse(Subscription s, Map<UUID, Category> catById, List<PriceHistoryDto> history) {
        Category cat = catById.get(s.getCategoryId());
        String catSlug = cat != null ? cat.getSlug() : s.getCategoryId().toString();
        return new SubscriptionResponse(
                s.getId(), s.getName(), s.getProvider(), catSlug, s.getCapabilityGroup(),
                s.getAmount(), s.getCurrency(), s.getBillingFrequency(), s.getCustomIntervalDays(),
                s.getStartDate(), s.getNextBillingDate(), s.getPaymentMethodLabel(), s.getStatus(),
                s.isReminderEnabled(), s.getReminderDaysBefore(), s.getNotes(),
                s.getLinkedEmail(), s.getLinkedPhone(),
                s.getLogoColor(), s.getLogoBadge(), history, s.getCreatedAt(), s.getUpdatedAt()
        );
    }
}

