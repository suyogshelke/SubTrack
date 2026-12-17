package com.subtrack.ai.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.subtrack.analytics.service.AnalyticsService;
import com.subtrack.common.enums.CurrencyCode;
import com.subtrack.contract.repository.ContractRepository;
import com.subtrack.license.repository.BusinessLicenseRepository;
import com.subtrack.notification.repository.NotificationRepository;
import com.subtrack.organization.service.OrganizationAuthorizationService;
import com.subtrack.subscription.repository.SubscriptionRepository;
import com.subtrack.subscription.service.SubscriptionService;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

class AiGeminiUnitTest {

    @Test
    void parsesFencedJsonAndActionsFromGeminiOutput() {
        GeminiClientService client = new GeminiClientService(
                new ObjectMapper(), "", "gemini-3.5-flash-lite", "gemini-3-flash-preview");

        String raw = """
                ```json
                {
                  "reply": "Opening Spending Intelligence for your account.",
                  "toolsInvoked": ["get_spending_summary"],
                  "highlights": [{"label": "Monthly", "value": "INR 649"}],
                  "followUps": ["My subscriptions"],
                  "actions": [{"type": "NAVIGATE", "label": "Open Analytics", "route": "/app/analytics"}]
                }
                ```
                """;
        var parsed = client.parseStructuredOutput(raw, "gemini-3.5-flash-lite");
        assertTrue(parsed.isPresent());
        assertEquals("Opening Spending Intelligence for your account.", parsed.get().reply());
        assertEquals(1, parsed.get().actions().size());
        assertEquals("NAVIGATE", parsed.get().actions().getFirst().type());
        assertEquals("/app/analytics", parsed.get().actions().getFirst().route());
    }

    @Test
    void fallsBackToDeterministicNavigationAndAnalysisWhenGeminiDisabled() {
        AnalyticsService analytics = mock(AnalyticsService.class);
        SubscriptionRepository subRepo = mock(SubscriptionRepository.class);
        SubscriptionService subSvc = mock(SubscriptionService.class);
        BusinessLicenseRepository licRepo = mock(BusinessLicenseRepository.class);
        ContractRepository contractRepo = mock(ContractRepository.class);
        NotificationRepository notifRepo = mock(NotificationRepository.class);
        OrganizationAuthorizationService authz = mock(OrganizationAuthorizationService.class);

        UUID userId = UUID.randomUUID();
        when(analytics.getPersonalOverview(userId, CurrencyCode.INR)).thenReturn(
                new AnalyticsService.OverviewDto(
                        1, 0,
                        new java.math.BigDecimal("649.00"),
                        new java.math.BigDecimal("7788.00"),
                        new java.math.BigDecimal("0.00"),
                        96, List.of(), List.of()
                )
        );
        when(analytics.getCategoryBreakdown(userId, CurrencyCode.INR)).thenReturn(List.of());
        when(subRepo.findByUserIdOrderByNextBillingDateAsc(userId)).thenReturn(List.of());
        when(notifRepo.findByUserIdOrderByCreatedAtDesc(userId)).thenReturn(List.of());

        GeminiClientService disabledGemini = new GeminiClientService(
                new ObjectMapper(), "", "gemini-3.5-flash-lite", "gemini-3-flash-preview");

        AiQueryService ai = new AiQueryService(
                analytics, subRepo, subSvc, licRepo, contractRepo, notifRepo, authz,
                disabledGemini, new ObjectMapper()
        );

        var res = ai.query(userId, new AiQueryService.AiChatRequest(
                "show analysis", CurrencyCode.INR, null, "/app/dashboard", "PERSONAL"));

        assertTrue(res.content().contains("Spending Intelligence"));
        assertFalse(res.actions().isEmpty());
        assertEquals("NAVIGATE", res.actions().getFirst().type());
        assertEquals("/app/analytics", res.actions().getFirst().route());
    }

    @Test
    void invokesMockedGeminiAndMapsActionIntoResponse() {
        AnalyticsService analytics = mock(AnalyticsService.class);
        SubscriptionRepository subRepo = mock(SubscriptionRepository.class);
        SubscriptionService subSvc = mock(SubscriptionService.class);
        BusinessLicenseRepository licRepo = mock(BusinessLicenseRepository.class);
        ContractRepository contractRepo = mock(ContractRepository.class);
        NotificationRepository notifRepo = mock(NotificationRepository.class);
        OrganizationAuthorizationService authz = mock(OrganizationAuthorizationService.class);
        GeminiClientService gemini = mock(GeminiClientService.class);

        UUID userId = UUID.randomUUID();
        when(analytics.getPersonalOverview(userId, CurrencyCode.INR)).thenReturn(
                new AnalyticsService.OverviewDto(
                        0, 0, java.math.BigDecimal.ZERO, java.math.BigDecimal.ZERO,
                        java.math.BigDecimal.ZERO, 100, List.of(), List.of()
                )
        );
        when(analytics.getCategoryBreakdown(userId, CurrencyCode.INR)).thenReturn(List.of());
        when(subRepo.findByUserIdOrderByNextBillingDateAsc(userId)).thenReturn(List.of());
        when(notifRepo.findByUserIdOrderByCreatedAtDesc(userId)).thenReturn(List.of());
        when(gemini.isConfigured()).thenReturn(true);
        when(gemini.generate(anyString(), anyString())).thenReturn(Optional.of(
                new GeminiClientService.GeminiResult(
                        "Taking you to Reports.",
                        List.of("navigate_reports"),
                        List.of(new GeminiClientService.GeminiHighlight("Section", "Reports")),
                        List.of("My subscriptions"),
                        List.of(new GeminiClientService.GeminiAction(
                                "NAVIGATE", "Open Reports", "/app/reports",
                                null, null, null, null, null, null, null, null)),
                        "gemini-3.5-flash-lite"
                )
        ));

        AiQueryService ai = new AiQueryService(
                analytics, subRepo, subSvc, licRepo, contractRepo, notifRepo, authz,
                gemini, new ObjectMapper()
        );

        var res = ai.query(userId, new AiQueryService.AiChatRequest(
                "reports", CurrencyCode.INR, null, "/app/dashboard", "PERSONAL"));

        verify(gemini, times(1)).generate(anyString(), anyString());
        assertEquals("Taking you to Reports.", res.content());
        assertEquals("gemini-3.5-flash-lite", res.modelUsed());
        assertEquals("/app/reports", res.actions().getFirst().route());
    }
}

