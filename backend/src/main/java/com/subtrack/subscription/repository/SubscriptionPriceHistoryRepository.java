package com.subtrack.subscription.repository;

import com.subtrack.subscription.entity.SubscriptionPriceHistory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SubscriptionPriceHistoryRepository extends JpaRepository<SubscriptionPriceHistory, UUID> {
    List<SubscriptionPriceHistory> findBySubscriptionIdInOrderByChangedAtDesc(List<UUID> subscriptionIds);
    List<SubscriptionPriceHistory> findBySubscriptionIdOrderByChangedAtDesc(UUID subscriptionId);
}

