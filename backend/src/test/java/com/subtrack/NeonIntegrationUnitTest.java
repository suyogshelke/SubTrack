package com.subtrack;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.subtrack.config.NeonEnvEnvironmentPostProcessor;
import com.subtrack.realtime.service.NeonRealtimeService;
import org.junit.jupiter.api.Test;

import java.util.Base64;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class NeonIntegrationUnitTest {

    @Test
    void parsesNeonConnectionStringIntoJdbcAndDatabaseName() {
        var parsed = NeonEnvEnvironmentPostProcessor.parsePostgresUri(
                "postgresql://subtrack_owner:secret123@ep-cool-pooler.us-east-2.aws.neon.tech/subtrack?sslmode=require");
        assertNotNull(parsed);
        assertEquals("jdbc:postgresql://ep-cool-pooler.us-east-2.aws.neon.tech/subtrack?sslmode=require", parsed.jdbcUrl());
        assertEquals("subtrack_owner", parsed.username());
        assertEquals("secret123", parsed.password());
        assertEquals("subtrack", parsed.databaseName());
    }

    @Test
    void sealsNeonRealtimeCapabilityAsCompactJwe() {
        byte[] rawKey = new byte[32];
        for (int i = 0; i < rawKey.length; i++) rawKey[i] = (byte) (i + 1);
        String secret = "nrt_live_1" + Base64.getUrlEncoder().withoutPadding().encodeToString(rawKey);

        NeonRealtimeService service = new NeonRealtimeService(
                new ObjectMapper(),
                "wss://realtime.example.neon.tech",
                secret,
                "subtrack"
        );
        assertTrue(service.isConfigured());

        var sealed = service.sealUserSubscriptionsQuery(UUID.randomUUID());
        assertEquals(64, sealed.queryFingerprint().length());
        assertTrue(sealed.expiresAt() > System.currentTimeMillis());
        String[] parts = sealed.capability().split("\\.", -1);
        assertEquals(5, parts.length);
        assertEquals("", parts[1]);
    }
}

