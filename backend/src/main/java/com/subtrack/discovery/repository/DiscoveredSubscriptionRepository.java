package com.subtrack.discovery.repository;

import com.subtrack.discovery.entity.DiscoveredSubscription;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface DiscoveredSubscriptionRepository extends JpaRepository<DiscoveredSubscription, UUID> {
    List<DiscoveredSubscription> findByOwnerUserIdAndLookupTypeAndLookupValueOrderByServiceNameAsc(
            UUID ownerUserId,
            String lookupType,
            String lookupValue
    );
}
