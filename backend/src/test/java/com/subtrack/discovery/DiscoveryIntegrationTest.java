package com.subtrack.discovery;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.subtrack.common.exception.AppException;
import com.subtrack.discovery.service.DiscoveryService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class DiscoveryIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void normalizesEmailAndMobileIdentifiersAndRejectsInvalidInput() {
        var emailId = DiscoveryService.parseIdentifier("  Suyog.Test@Gmail.COM ");
        assertEquals("EMAIL", emailId.lookupType());
        assertEquals("suyog.test@gmail.com", emailId.lookupValue());

        var mobileId = DiscoveryService.parseIdentifier("8275853597");
        assertEquals("MOBILE", mobileId.lookupType());
        assertEquals("+918275853597", mobileId.lookupValue());

        var intlId = DiscoveryService.parseIdentifier("+1 (415) 555-0199");
        assertEquals("MOBILE", intlId.lookupType());
        assertEquals("+14155550199", intlId.lookupValue());

        assertThrows(AppException.class, () -> DiscoveryService.parseIdentifier("abc"));
    }

    @Test
    void returnsZeroForUnlinkedMobileAndOnlyFindsRealScannedOrLinkedSubscriptions() throws Exception {
        String regBody = """
                {
                  "fullName": "Suyog Test",
                  "email": "suyog.real@subtrack.io",
                  "password": "Password123",
                  "accountType": "BUSINESS",
                  "organizationName": "NovaStack Pvt Ltd",
                  "phoneNumber": "8275853597"
                }
                """;
        MvcResult regRes = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(regBody))
                .andExpect(status().isCreated())
                .andReturn();

        JsonNode regJson = objectMapper.readTree(regRes.getResponse().getContentAsString());
        String token = regJson.at("/data/accessToken").asText();

        // 1. Fresh account searching mobile returns ZERO fake subscriptions
        mockMvc.perform(post("/api/v1/discovery/search")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"query\":\"8275853597\",\"scope\":\"PERSONAL\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.matchedCount").value(0))
                .andExpect(jsonPath("$.data.results.length()").value(0));

        // 2. Scan real Jio ₹399 recharge alert -> extracts ONLY JioHotstar (never Spotify/YouTube!)
        MvcResult jioScan = mockMvc.perform(post("/api/v1/discovery/scan-text")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"text\":\"Jio recharge Rs 399 successful with JioHotstar claimed\",\"linkedIdentifier\":\"8275853597\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.items.length()").value(1))
                .andExpect(jsonPath("$.data.items[0].provider").value("Reliance Jio / Hotstar"))
                .andReturn();

        JsonNode jioItem = objectMapper.readTree(jioScan.getResponse().getContentAsString()).at("/data/items/0");

        // Import JioHotstar linked specifically to mobile +918275853597
        String importJioBody = objectMapper.writeValueAsString(java.util.Map.of(
                "targetMode", "PERSONAL",
                "items", java.util.List.of(java.util.Map.ofEntries(
                        java.util.Map.entry("serviceName", jioItem.get("serviceName").asText()),
                        java.util.Map.entry("provider", jioItem.get("provider").asText()),
                        java.util.Map.entry("categoryId", jioItem.get("categoryId").asText()),
                        java.util.Map.entry("capabilityGroup", jioItem.get("capabilityGroup").asText()),
                        java.util.Map.entry("amount", 399.00),
                        java.util.Map.entry("currency", "INR"),
                        java.util.Map.entry("billingFrequency", "QUARTERLY"),
                        java.util.Map.entry("paymentMethodLabel", "Jio Recharge"),
                        java.util.Map.entry("status", "ACTIVE"),
                        java.util.Map.entry("linkedPhone", "+918275853597"),
                        java.util.Map.entry("notes", "Claimed on Jio Rs 399 recharge")
                ))
        ));

        mockMvc.perform(post("/api/v1/discovery/import")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(importJioBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.importedCount").value(1));

        // Import Google One + Canva Pro linked to email suyog.real@subtrack.io
        String importMailBody = """
                {
                  "targetMode": "PERSONAL",
                  "items": [
                    {
                      "serviceName": "Google One",
                      "provider": "Google",
                      "categoryId": "cat-cloud",
                      "capabilityGroup": "CLOUD_STORAGE",
                      "amount": 130.00,
                      "currency": "INR",
                      "billingFrequency": "MONTHLY",
                      "status": "ACTIVE",
                      "linkedEmail": "suyog.real@subtrack.io"
                    },
                    {
                      "serviceName": "Canva Pro",
                      "provider": "Canva",
                      "categoryId": "cat-design",
                      "capabilityGroup": "DESIGN_SUITE",
                      "amount": 499.00,
                      "currency": "INR",
                      "billingFrequency": "MONTHLY",
                      "status": "ACTIVE",
                      "linkedEmail": "suyog.real@subtrack.io"
                    }
                  ]
                }
                """;
        mockMvc.perform(post("/api/v1/discovery/import")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(importMailBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.importedCount").value(2));

        // 3. Search mobile 8275853597 -> ONLY JioHotstar is returned!
        mockMvc.perform(post("/api/v1/discovery/search")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"query\":\"8275853597\",\"scope\":\"PERSONAL\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.matchedCount").value(1))
                .andExpect(jsonPath("$.data.results[0].provider").value("Reliance Jio / Hotstar"));

        // 4. Search email suyog.real@subtrack.io -> ONLY Google One & Canva Pro are returned!
        mockMvc.perform(post("/api/v1/discovery/search")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"query\":\"suyog.real@subtrack.io\",\"scope\":\"PERSONAL\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.matchedCount").value(2));

        // 5. Verify subscriptions exist in /api/v1/subscriptions
        mockMvc.perform(get("/api/v1/subscriptions")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(3));
    }
}
