package com.subtrack.auth.repository;

import com.subtrack.auth.entity.RefreshToken;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RefreshTokenRepository extends JpaRepository<RefreshToken, UUID> {
    Optional<RefreshToken> findByTokenHash(String tokenHash);
    List<RefreshToken> findByFamilyIdAndRevokedAtIsNull(UUID familyId);
    List<RefreshToken> findByUserIdAndRevokedAtIsNull(UUID userId);
}

