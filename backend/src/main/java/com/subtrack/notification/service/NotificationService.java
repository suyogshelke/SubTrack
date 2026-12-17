package com.subtrack.notification.service;

import com.subtrack.auth.UserPrincipal;
import com.subtrack.common.enums.SubscriptionStatus;
import com.subtrack.common.exception.AppException;
import com.subtrack.common.response.ApiResponse;
import com.subtrack.notification.entity.Notification;
import com.subtrack.notification.repository.NotificationRepository;
import com.subtrack.subscription.entity.Subscription;
import com.subtrack.subscription.repository.SubscriptionRepository;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

@Service
public class NotificationService {
    private final NotificationRepository notificationRepository;
    private final SubscriptionRepository subscriptionRepository;

    public NotificationService(
            NotificationRepository notificationRepository,
            SubscriptionRepository subscriptionRepository
    ) {
        this.notificationRepository = notificationRepository;
        this.subscriptionRepository = subscriptionRepository;
    }

    @Scheduled(cron = "0 0 9 * * *", zone = "UTC")
    @Transactional
    public void scanUpcomingRenewals() {
        LocalDate today = LocalDate.now();
        List<Subscription> allSubs = subscriptionRepository.findAll();
        for (Subscription sub : allSubs) {
            if (!sub.isReminderEnabled()) continue;
            if (sub.getStatus() != SubscriptionStatus.ACTIVE && sub.getStatus() != SubscriptionStatus.TRIAL) continue;

            long daysUntil = ChronoUnit.DAYS.between(today, sub.getNextBillingDate());
            if (daysUntil >= 0 && daysUntil <= sub.getReminderDaysBefore()) {
                String type = sub.getStatus() == SubscriptionStatus.TRIAL ? "TRIAL_EXPIRING" : "RENEWAL_REMINDER";
                String key = type + ":" + sub.getId() + ":" + sub.getNextBillingDate();
                if (notificationRepository.existsByIdempotencyKey(key)) continue;

                Notification n = new Notification();
                n.setId(UUID.randomUUID());
                n.setUserId(sub.getUserId());
                n.setScope("PERSONAL");
                n.setType(type);
                n.setTitle(sub.getName() + " renews in " + daysUntil + " day(s)");
                n.setMessage(sub.getProvider() + " (" + sub.getAmount() + " " + sub.getCurrency() + ") is scheduled for " + sub.getNextBillingDate());
                n.setIdempotencyKey(key);
                n.setCreatedAt(Instant.now());
                notificationRepository.save(n);
            }
        }
    }

    @RestController
    @RequestMapping("/api/v1/notifications")
    public static class NotificationController {
        private final NotificationRepository notificationRepository;

        public NotificationController(NotificationRepository notificationRepository) {
            this.notificationRepository = notificationRepository;
        }

        @GetMapping
        public ApiResponse<List<Notification>> list(@AuthenticationPrincipal UserPrincipal principal) {
            return ApiResponse.ok(notificationRepository.findByUserIdOrderByCreatedAtDesc(principal.getUserId()));
        }

        @PatchMapping("/{id}/read")
        @Transactional
        public ApiResponse<Notification> markRead(
                @AuthenticationPrincipal UserPrincipal principal,
                @PathVariable UUID id
        ) {
            Notification n = notificationRepository.findByIdAndUserId(id, principal.getUserId())
                    .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "NOTIFICATION_NOT_FOUND", "Notification not found."));
            n.setRead(true);
            return ApiResponse.ok(notificationRepository.save(n));
        }

        @PatchMapping("/read-all")
        @Transactional
        public ApiResponse<Void> markAllRead(@AuthenticationPrincipal UserPrincipal principal) {
            List<Notification> items = notificationRepository.findByUserIdOrderByCreatedAtDesc(principal.getUserId());
            items.forEach(n -> n.setRead(true));
            notificationRepository.saveAll(items);
            return ApiResponse.ok(null);
        }
    }
}

