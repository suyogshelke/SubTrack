package com.subtrack.subscription.repository;

import com.subtrack.subscription.entity.Subscription;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SubscriptionRepository extends JpaRepository<Subscription, UUID> {
    List<Subscription> findByUserIdOrderByNextBillingDateAsc(UUID userId);
    Optional<Subscription> findByIdAndUserId(UUID id, UUID userId);
}

