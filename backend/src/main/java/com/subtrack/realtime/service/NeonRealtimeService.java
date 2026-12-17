package com.subtrack.realtime.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.subtrack.common.exception.AppException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import javax.crypto.Cipher;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.*;

/**
 * Implements Neon Realtime capability sealing (Compact-JWE A256GCM + SHA-256 fingerprint)
 * matching @neon/realtime v0.2 protocol so Spring Boot seals user-authorized SQL queries.
 */
@Service
public class NeonRealtimeService {
    private static final String SECRET_PREFIX = "nrt_live_1";
    private static final int KEY_BYTES = 32;
    private static final int IV_BYTES = 12;
    private static final int TAG_BITS = 128;
    private static final long LIFETIME_SECONDS = 60;
    private static final int UUID_PG_OID = 2950;
    private static final byte[] FINGERPRINT_DOMAIN = "neon-live-query-fingerprint-v1\0".getBytes(StandardCharsets.UTF_8);

    private final ObjectMapper objectMapper;
    private final String realtimeUrl;
    private final String databaseName;
    private final SecretKey aesKey;
    private final SecureRandom secureRandom = new SecureRandom();

    public NeonRealtimeService(
            ObjectMapper objectMapper,
            @Value("${app.neon.realtime.url:}") String realtimeUrl,
            @Value("${app.neon.realtime.secret:}") String realtimeSecret,
            @Value("${app.neon.realtime.database:subtrack}") String databaseName
    ) {
        this.objectMapper = objectMapper;
        this.realtimeUrl = realtimeUrl;
        this.databaseName = (databaseName == null || databaseName.isBlank()) ? "subtrack" : databaseName;
        this.aesKey = parseSecret(realtimeSecret);
    }

    public boolean isConfigured() {
        return aesKey != null && realtimeUrl != null && !realtimeUrl.isBlank();
    }

    public record RealtimeStatusDto(boolean configured, String url, String database) {}
    public record SealedLiveQueryDto(String capability, String queryFingerprint, long expiresAt) {}

    public RealtimeStatusDto getStatus() {
        return new RealtimeStatusDto(isConfigured(), realtimeUrl, databaseName);
    }

    public SealedLiveQueryDto sealUserSubscriptionsQuery(UUID userId) {
        String sql = "SELECT id, user_id, category_id, capability_group, subscription_name, provider_name, " +
                "amount, currency, billing_frequency, next_billing_date, status, logo_color, logo_badge " +
                "FROM subscriptions WHERE user_id = $1::uuid ORDER BY next_billing_date ASC";
        return sealQueryWithUuidParam(sql, userId);
    }

    public SealedLiveQueryDto sealUserNotificationsQuery(UUID userId) {
        String sql = "SELECT id, user_id, scope, notification_type, title, message, read_status, created_at " +
                "FROM notifications WHERE user_id = $1::uuid ORDER BY created_at DESC";
        return sealQueryWithUuidParam(sql, userId);
    }

    public SealedLiveQueryDto sealQueryWithUuidParam(String sql, UUID paramValue) {
        if (aesKey == null) {
            throw new AppException(HttpStatus.SERVICE_UNAVAILABLE, "REALTIME_NOT_CONFIGURED",
                    "NEON_REALTIME_SECRET is not configured.");
        }
        try {
            String base64Param = Base64.getEncoder().encodeToString(
                    paramValue.toString().getBytes(StandardCharsets.UTF_8));

            Map<String, Object> paramObj = new LinkedHashMap<>();
            paramObj.put("type_oid", UUID_PG_OID);
            paramObj.put("value", base64Param);
            List<Map<String, Object>> parameters = List.of(paramObj);

            Map<String, Object> canonical = new LinkedHashMap<>();
            canonical.put("sql", sql);
            canonical.put("parameters", parameters);
            byte[] canonicalBytes = objectMapper.writeValueAsBytes(canonical);

            MessageDigest sha256 = MessageDigest.getInstance("SHA-256");
            sha256.update(FINGERPRINT_DOMAIN);
            sha256.update(canonicalBytes);
            String fingerprint = HexFormat.of().formatHex(sha256.digest());

            long issuedAt = Instant.now().getEpochSecond();
            long expiresAt = issuedAt + LIFETIME_SECONDS;

            Map<String, Object> issuerMeta = new LinkedHashMap<>();
            issuerMeta.put("sdk", "javascript");
            issuerMeta.put("release_line", "0.2");
            issuerMeta.put("query_source", "custom");

            Map<String, Object> claims = new LinkedHashMap<>();
            claims.put("v", 2);
            claims.put("aud", "realtime-proxy");
            claims.put("database", databaseName);
            claims.put("error_details", "safe");
            claims.put("issuer", issuerMeta);
            claims.put("query_fingerprint", fingerprint);
            claims.put("sql", sql);
            claims.put("parameters", parameters);
            claims.put("iat", issuedAt);
            claims.put("exp", expiresAt);

            Map<String, Object> header = new LinkedHashMap<>();
            header.put("alg", "dir");
            header.put("enc", "A256GCM");
            header.put("v", 2);

            String encodedHeader = b64Url(objectMapper.writeValueAsBytes(header));
            byte[] iv = new byte[IV_BYTES];
            secureRandom.nextBytes(iv);

            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, aesKey, new GCMParameterSpec(TAG_BITS, iv));
            cipher.updateAAD(encodedHeader.getBytes(StandardCharsets.US_ASCII));
            byte[] encryptedWithTag = cipher.doFinal(objectMapper.writeValueAsBytes(claims));

            int tagOffset = encryptedWithTag.length - 16;
            byte[] ciphertext = Arrays.copyOfRange(encryptedWithTag, 0, tagOffset);
            byte[] tag = Arrays.copyOfRange(encryptedWithTag, tagOffset, encryptedWithTag.length);

            String capability = String.join(".",
                    encodedHeader,
                    "",
                    b64Url(iv),
                    b64Url(ciphertext),
                    b64Url(tag)
            );

            return new SealedLiveQueryDto(capability, fingerprint, expiresAt * 1000L);
        } catch (Exception e) {
            throw new AppException(HttpStatus.INTERNAL_SERVER_ERROR, "REALTIME_SEAL_FAILED",
                    "Failed to seal Neon Realtime query: " + e.getMessage());
        }
    }

    private static SecretKey parseSecret(String secret) {
        if (secret == null || !secret.startsWith(SECRET_PREFIX)) return null;
        try {
            byte[] raw = Base64.getUrlDecoder().decode(secret.substring(SECRET_PREFIX.length()));
            if (raw.length != KEY_BYTES) return null;
            return new SecretKeySpec(raw, "AES");
        } catch (IllegalArgumentException ignored) {
            return null;
        }
    }

    private static String b64Url(byte[] bytes) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}

