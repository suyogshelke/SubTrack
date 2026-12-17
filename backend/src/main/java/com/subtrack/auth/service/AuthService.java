package com.subtrack.auth.service;

import com.subtrack.auth.JwtService;
import com.subtrack.auth.dto.AuthDtos.*;
import com.subtrack.auth.entity.RefreshToken;
import com.subtrack.auth.repository.RefreshTokenRepository;
import com.subtrack.common.enums.CurrencyCode;
import com.subtrack.common.enums.OrgRole;
import com.subtrack.common.exception.AppException;
import com.subtrack.organization.entity.Organization;
import com.subtrack.organization.entity.OrganizationMember;
import com.subtrack.organization.repository.OrganizationMemberRepository;
import com.subtrack.organization.repository.OrganizationRepository;
import com.subtrack.user.entity.Role;
import com.subtrack.user.entity.User;
import com.subtrack.user.entity.UserPreference;
import com.subtrack.user.repository.RoleRepository;
import com.subtrack.user.repository.UserPreferenceRepository;
import com.subtrack.user.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
public class AuthService {
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final UserPreferenceRepository preferenceRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final OrganizationRepository organizationRepository;
    private final OrganizationMemberRepository memberRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final DemoSeedService demoSeedService;

    public AuthService(
            UserRepository userRepository,
            RoleRepository roleRepository,
            UserPreferenceRepository preferenceRepository,
            RefreshTokenRepository refreshTokenRepository,
            OrganizationRepository organizationRepository,
            OrganizationMemberRepository memberRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            DemoSeedService demoSeedService
    ) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.preferenceRepository = preferenceRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.organizationRepository = organizationRepository;
        this.memberRepository = memberRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.demoSeedService = demoSeedService;
    }

    @Transactional
    public AuthTokenResponse register(RegisterRequest req) {
        if (userRepository.existsByEmailIgnoreCase(req.email())) {
            throw new AppException(HttpStatus.CONFLICT, "EMAIL_EXISTS", "An account with this email already exists.");
        }

        Instant now = Instant.now();
        Role userRole = roleRepository.findByName("ROLE_USER")
                .orElseThrow(() -> new AppException(HttpStatus.INTERNAL_SERVER_ERROR, "ROLE_MISSING", "Default role missing."));

        User user = new User();
        user.setId(UUID.randomUUID());
        user.setFullName(req.fullName().trim());
        user.setEmail(req.email().trim().toLowerCase());
        if (req.phoneNumber() != null && !req.phoneNumber().isBlank()) {
            user.setPhoneNumber(req.phoneNumber().trim());
        }
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setDefaultCurrency(CurrencyCode.INR);
        user.setCreatedAt(now);
        user.setUpdatedAt(now);
        user.setRoles(Set.of(userRole));
        userRepository.save(user);

        UserPreference pref = new UserPreference();
        pref.setUserId(user.getId());
        pref.setUpdatedAt(now);
        preferenceRepository.save(pref);

        if ("BUSINESS".equalsIgnoreCase(req.accountType())) {
            String orgName = (req.organizationName() != null && !req.organizationName().isBlank())
                    ? req.organizationName().trim()
                    : user.getFullName() + " Workspace";
            Organization org = new Organization();
            org.setId(UUID.randomUUID());
            org.setName(orgName);
            org.setSlug("org-" + org.getId().toString().substring(0, 8));
            org.setOwnerId(user.getId());
            org.setCompanyEmail(user.getEmail());
            org.setAnnualSaasBudget(new BigDecimal("1200000.00"));
            org.setCreatedAt(now);
            org.setUpdatedAt(now);
            organizationRepository.save(org);

            OrganizationMember member = new OrganizationMember();
            member.setId(UUID.randomUUID());
            member.setOrganizationId(org.getId());
            member.setUserId(user.getId());
            member.setFullName(user.getFullName());
            member.setEmail(user.getEmail());
            member.setRole(OrgRole.OWNER);
            member.setInviteStatus("ACTIVE");
            member.setJoinedAt(LocalDate.now());
            member.setAvatarInitials(user.getFullName().substring(0, Math.min(2, user.getFullName().length())).toUpperCase());
            memberRepository.save(member);
        }

        return issueTokens(user, UUID.randomUUID());
    }

    @Transactional
    public AuthTokenResponse login(LoginRequest req) {
        User user = userRepository.findByEmailIgnoreCase(req.email().trim())
                .orElseThrow(() -> new AppException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid email or password."));
        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw new AppException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid email or password.");
        }
        return issueTokens(user, UUID.randomUUID());
    }

    @Transactional
    public AuthTokenResponse demoLogin() {
        String demoEmail = "demo@subtrack.io";
        User user = userRepository.findByEmailIgnoreCase(demoEmail).orElseGet(() -> {
            Instant now = Instant.now();
            Role role = roleRepository.findByName("ROLE_USER").orElseThrow();
            User u = new User();
            u.setId(UUID.randomUUID());
            u.setFullName("Aarav Mehta");
            u.setEmail(demoEmail);
            u.setPasswordHash(passwordEncoder.encode("DemoPass123!"));
            u.setDefaultCurrency(CurrencyCode.INR);
            u.setCreatedAt(now);
            u.setUpdatedAt(now);
            u.setRoles(Set.of(role));
            userRepository.save(u);

            UserPreference pref = new UserPreference();
            pref.setUserId(u.getId());
            pref.setUpdatedAt(now);
            preferenceRepository.save(pref);
            return u;
        });

        demoSeedService.seedWorkspaceForUser(user);
        return issueTokens(user, UUID.randomUUID());
    }

    @Transactional
    public AuthTokenResponse refresh(RefreshRequest req) {
        String hash = JwtService.hashToken(req.refreshToken());
        RefreshToken existing = refreshTokenRepository.findByTokenHash(hash)
                .orElseThrow(() -> new AppException(HttpStatus.UNAUTHORIZED, "INVALID_REFRESH_TOKEN", "Refresh token is invalid."));

        if (existing.getRevokedAt() != null) {
            // Reuse detected: revoke entire token family
            Instant now = Instant.now();
            refreshTokenRepository.findByFamilyIdAndRevokedAtIsNull(existing.getFamilyId())
                    .forEach(t -> t.setRevokedAt(now));
            throw new AppException(HttpStatus.UNAUTHORIZED, "TOKEN_REUSE_DETECTED", "Session revoked due to refresh token reuse.");
        }

        if (existing.getExpiresAt().isBefore(Instant.now())) {
            throw new AppException(HttpStatus.UNAUTHORIZED, "REFRESH_EXPIRED", "Refresh token expired.");
        }

        existing.setRevokedAt(Instant.now());
        refreshTokenRepository.save(existing);

        User user = userRepository.findById(existing.getUserId())
                .orElseThrow(() -> new AppException(HttpStatus.UNAUTHORIZED, "USER_NOT_FOUND", "User not found."));
        return issueTokens(user, existing.getFamilyId());
    }

    @Transactional
    public void logout(UUID userId) {
        Instant now = Instant.now();
        List<RefreshToken> active = refreshTokenRepository.findByUserIdAndRevokedAtIsNull(userId);
        active.forEach(t -> t.setRevokedAt(now));
        refreshTokenRepository.saveAll(active);
    }

    @Transactional(readOnly = true)
    public UserProfileDto getProfile(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new AppException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found."));
        List<OrganizationMember> memberships = memberRepository.findByUserId(userId);
        UUID orgId = null;
        String orgName = null;
        if (!memberships.isEmpty()) {
            orgId = memberships.getFirst().getOrganizationId();
            orgName = organizationRepository.findById(orgId).map(Organization::getName).orElse(null);
        }
        return new UserProfileDto(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getPhoneNumber(),
                user.getDefaultCurrency(),
                orgId,
                orgName
        );
    }

    private AuthTokenResponse issueTokens(User user, UUID familyId) {
        List<String> roles = user.getRoles().stream().map(Role::getName).toList();
        String accessToken = jwtService.generateAccessToken(user.getId(), user.getEmail(), roles);
        String rawRefresh = UUID.randomUUID() + "." + UUID.randomUUID();

        RefreshToken rt = new RefreshToken();
        rt.setId(UUID.randomUUID());
        rt.setUserId(user.getId());
        rt.setTokenHash(JwtService.hashToken(rawRefresh));
        rt.setFamilyId(familyId);
        rt.setCreatedAt(Instant.now());
        rt.setExpiresAt(Instant.now().plusSeconds(jwtService.getRefreshTtlSeconds()));
        refreshTokenRepository.save(rt);

        return new AuthTokenResponse(
                accessToken,
                rawRefresh,
                jwtService.getAccessTtlSeconds(),
                getProfile(user.getId())
        );
    }
}

