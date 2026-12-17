package com.subtrack;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SubTrackIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void healthEndpointIsPublicAndUp() throws Exception {
        mockMvc.perform(get("/"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.status").value("UP"));

        mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));
    }

    @Test
    void enforcesAuthSubscriptionCrudPriceHistoryAndAiGrounding() throws Exception {
        // 1. Register user
        String regBody = """
                {
                  "fullName": "Riya Kapoor",
                  "email": "riya@testsubtrack.io",
                  "password": "Password123",
                  "accountType": "PERSONAL"
                }
                """;
        MvcResult regRes = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(regBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty())
                .andReturn();

        JsonNode regJson = objectMapper.readTree(regRes.getResponse().getContentAsString());
        String token = regJson.path("data").path("accessToken").asText();
        String refreshToken = regJson.path("data").path("refreshToken").asText();

        // 2. Reject negative subscription amount
        String badSub = """
                {
                  "name": "Bad Plan",
                  "provider": "Test",
                  "categoryId": "cat-cloud",
                  "capabilityGroup": "CLOUD_STORAGE",
                  "amount": -100,
                  "currency": "INR",
                  "billingFrequency": "MONTHLY",
                  "startDate": "2026-12-01",
                  "nextBillingDate": "2027-01-01",
                  "paymentMethodLabel": "HDFC ••1111",
                  "status": "ACTIVE",
                  "reminderEnabled": true,
                  "reminderDaysBefore": 3
                }
                """;
        mockMvc.perform(post("/api/v1/subscriptions")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(badSub))
                .andExpect(status().isBadRequest());

        // 3. Create valid subscription & update price -> triggers price history
        String validSub = """
                {
                  "name": "Cult.fit Pro",
                  "provider": "Cult.fit",
                  "categoryId": "cat-fitness",
                  "capabilityGroup": "FITNESS_WELLNESS",
                  "amount": 499.00,
                  "currency": "INR",
                  "billingFrequency": "MONTHLY",
                  "startDate": "2026-11-01",
                  "nextBillingDate": "2026-12-20",
                  "paymentMethodLabel": "UPI",
                  "status": "ACTIVE",
                  "reminderEnabled": true,
                  "reminderDaysBefore": 3
                }
                """;
        MvcResult created = mockMvc.perform(post("/api/v1/subscriptions")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validSub))
                .andExpect(status().isCreated())
                .andReturn();
        String subId = objectMapper.readTree(created.getResponse().getContentAsString())
                .path("data").path("id").asText();

        String hikedSub = validSub.replace("499.00", "599.00");
        mockMvc.perform(put("/api/v1/subscriptions/" + subId)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(hikedSub))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.priceHistory", hasSize(1)));

        // 4. Analytics detects 20% price hike
        mockMvc.perform(get("/api/v1/analytics/overview?currency=INR")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.monthlySpend").value(599.0))
                .andExpect(jsonPath("$.data.priceIncreases[0].percentIncrease").value(20.0));

        // 5. AI chat retrieves grounded values
        mockMvc.perform(post("/api/v1/ai/chat")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"prompt\":\"How much did I spend this month?\",\"currency\":\"INR\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.toolsInvoked", hasItem("get_spending_summary")));

        // 6. Refresh token rotation & reuse detection
        mockMvc.perform(post("/api/v1/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"refreshToken\":\"" + refreshToken + "\"}"))
                .andExpect(status().isOk());

        // Reusing old refresh token must fail with 401
        mockMvc.perform(post("/api/v1/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"refreshToken\":\"" + refreshToken + "\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void enforcesBusinessTenantIsolationLicenseCapacityAndAuditLogs() throws Exception {
        // Register Org Owner A
        MvcResult resA = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName": "Vikram Owner",
                                  "email": "vikram@org-a.io",
                                  "password": "Password123",
                                  "accountType": "BUSINESS",
                                  "organizationName": "Org A Corp"
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode jsonA = objectMapper.readTree(resA.getResponse().getContentAsString());
        String tokenA = jsonA.path("data").path("accessToken").asText();
        String orgAId = jsonA.path("data").path("user").path("defaultOrganizationId").asText();

        // Register Outsider User B
        MvcResult resB = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fullName": "Outsider User",
                                  "email": "outsider@org-b.io",
                                  "password": "Password123",
                                  "accountType": "PERSONAL"
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        String tokenB = objectMapper.readTree(resB.getResponse().getContentAsString())
                .path("data").path("accessToken").asText();

        // Cross-tenant access must be blocked with 403 Forbidden
        mockMvc.perform(get("/api/v1/organizations/" + orgAId + "/licenses")
                        .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isForbidden());

        // Create department & 2 employees, plus 1-seat license pool
        MvcResult deptRes = mockMvc.perform(post("/api/v1/organizations/" + orgAId + "/departments")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Design\",\"monthlyBudget\":50000,\"currency\":\"INR\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String deptId = objectMapper.readTree(deptRes.getResponse().getContentAsString()).path("data").path("id").asText();

        MvcResult emp1Res = mockMvc.perform(post("/api/v1/organizations/" + orgAId + "/members/invite")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Emp One\",\"email\":\"emp1@org-a.io\",\"departmentId\":\"" + deptId + "\",\"role\":\"MEMBER\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String emp1Id = objectMapper.readTree(emp1Res.getResponse().getContentAsString()).path("data").path("id").asText();

        MvcResult emp2Res = mockMvc.perform(post("/api/v1/organizations/" + orgAId + "/members/invite")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Emp Two\",\"email\":\"emp2@org-a.io\",\"departmentId\":\"" + deptId + "\",\"role\":\"MEMBER\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String emp2Id = objectMapper.readTree(emp2Res.getResponse().getContentAsString()).path("data").path("id").asText();

        MvcResult licRes = mockMvc.perform(post("/api/v1/organizations/" + orgAId + "/licenses")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"softwareName\":\"Figma Pro\",\"vendorName\":\"Figma\",\"departmentId\":\"" + deptId + "\",\"licenseType\":\"PER_SEAT\",\"totalLicenses\":1,\"costPerLicense\":1200,\"currency\":\"INR\",\"billingCycle\":\"MONTHLY\",\"renewalDate\":\"2027-01-20\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String licId = objectMapper.readTree(licRes.getResponse().getContentAsString()).path("data").path("id").asText();

        // Assign seat 1 -> succeeds
        mockMvc.perform(post("/api/v1/organizations/" + orgAId + "/licenses/" + licId + "/assign")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"employeeId\":\"" + emp1Id + "\"}"))
                .andExpect(status().isCreated());

        // Assign seat 2 when pool is 1/1 -> 409 Conflict
        mockMvc.perform(post("/api/v1/organizations/" + orgAId + "/licenses/" + licId + "/assign")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"employeeId\":\"" + emp2Id + "\"}"))
                .andExpect(status().isConflict());

        // Audit logs recorded invites, license creation & assignment
        mockMvc.perform(get("/api/v1/organizations/" + orgAId + "/audit-logs")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(greaterThanOrEqualTo(4))));
    }
}

