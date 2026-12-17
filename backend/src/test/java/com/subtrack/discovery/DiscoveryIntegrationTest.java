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

        var mobileId = DiscoveryService.parseIdentifier("98765 43210");
        assertEquals("MOBILE", mobileId.lookupType());
        assertEquals("+919876543210", mobileId.lookupValue());

        var intlId = DiscoveryService.parseIdentifier("+1 (415) 555-0199");
        assertEquals("MOBILE", intlId.lookupType());
        assertEquals("+14155550199", intlId.lookupValue());

        assertThrows(AppException.class, () -> DiscoveryService.parseIdentifier("abc"));
    }

    @Test
    void searchesByMobileAndEmailAndImportsIntoPersonalAndBusinessDashboards() throws Exception {
        String regBody = """
                {
                  "fullName": "Neha Sharma",
                  "email": "neha.discover@subtrack.io",
                  "password": "Password123",
                  "accountType": "PERSONAL",
                  "phoneNumber": "9876543210"
                }
                """;
        MvcResult regRes = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(regBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.user.phoneNumber").value("9876543210"))
                .andReturn();

        JsonNode regJson = objectMapper.readTree(regRes.getResponse().getContentAsString());
        String token = regJson.at("/data/accessToken").asText();

        // 1. Search seeded mobile number (+919876543210)
        MvcResult mobileSearch = mockMvc.perform(post("/api/v1/discovery/search")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"query\":\"9876543210\",\"scope\":\"PERSONAL\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.lookupType").value("MOBILE"))
                .andExpect(jsonPath("$.data.normalizedQuery").value("+919876543210"))
                .andReturn();

        JsonNode mobileNode = objectMapper.readTree(mobileSearch.getResponse().getContentAsString());
        JsonNode results = mobileNode.at("/data/results");
        assertTrue(results.size() >= 4);
        String firstId = results.get(0).get("id").asText();
        String firstServiceName = results.get(0).get("serviceName").asText();

        // 2. Import into Personal "My Subscriptions"
        mockMvc.perform(post("/api/v1/discovery/import")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"discoveryIds\":[\"" + firstId + "\"],\"targetMode\":\"PERSONAL\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.importedCount").value(1))
                .andExpect(jsonPath("$.data.importedSubscriptions[0].name").value(firstServiceName));

        // 3. Re-search confirms item is now marked alreadyTrackedPersonal = true
        mockMvc.perform(post("/api/v1/discovery/search")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"query\":\"9876543210\",\"scope\":\"PERSONAL\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.alreadyTrackedCount").value(1));

        // 4. Verify subscription is live in /api/v1/subscriptions
        mockMvc.perform(get("/api/v1/subscriptions")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].name").value(firstServiceName));

        // 5. Search corporate email from Business dashboard & import as Business License (auto-provisions workspace)
        MvcResult bizSearch = mockMvc.perform(post("/api/v1/discovery/search")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"query\":\"founder@novapay.in\",\"scope\":\"BUSINESS\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.lookupType").value("EMAIL"))
                .andReturn();

        JsonNode bizResults = objectMapper.readTree(bizSearch.getResponse().getContentAsString()).at("/data/results");
        assertTrue(bizResults.size() >= 4);
        String bizFirstId = bizResults.get(0).get("id").asText();

        mockMvc.perform(post("/api/v1/discovery/import")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"discoveryIds\":[\"" + bizFirstId + "\"],\"targetMode\":\"BUSINESS_LICENSE\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.importedCount").value(1))
                .andExpect(jsonPath("$.data.organizationId").isNotEmpty())
                .andExpect(jsonPath("$.data.importedLicenses[0].softwareName").isNotEmpty());
    }
}

