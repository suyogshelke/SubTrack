package com.subtrack.auth.dto;

import com.subtrack.common.enums.CurrencyCode;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public final class AuthDtos {
    private AuthDtos() {}

    public record RegisterRequest(
            @NotBlank @Size(min = 2, max = 120) String fullName,
            @NotBlank @Email String email,
            @NotBlank @Size(min = 8, max = 100) String password,
            String accountType,
            String organizationName,
            @Size(max = 32) String phoneNumber
    ) {
        public RegisterRequest(String fullName, String email, String password, String accountType, String organizationName) {
            this(fullName, email, password, accountType, organizationName, null);
        }
    }

    public record LoginRequest(
            @NotBlank @Email String email,
            @NotBlank String password
    ) {}

    public record RefreshRequest(@NotBlank String refreshToken) {}

    public record UserProfileDto(
            UUID id,
            String fullName,
            String email,
            String phoneNumber,
            CurrencyCode defaultCurrency,
            UUID defaultOrganizationId,
            String defaultOrganizationName
    ) {
        public UserProfileDto(
                UUID id,
                String fullName,
                String email,
                CurrencyCode defaultCurrency,
                UUID defaultOrganizationId,
                String defaultOrganizationName
        ) {
            this(id, fullName, email, null, defaultCurrency, defaultOrganizationId, defaultOrganizationName);
        }
    }

    public record AuthTokenResponse(
            String accessToken,
            String refreshToken,
            long expiresInSeconds,
            UserProfileDto user
    ) {}
}

