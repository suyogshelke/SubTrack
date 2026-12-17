package com.subtrack.ai.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.*;

/**
 * Invokes Google Gemini generateContent REST API using x-goog-api-key header
 * and parses structured assistant responses + dashboard action intents.
 */
@Service
public class GeminiClientService {
    private static final Logger log = LoggerFactory.getLogger(GeminiClientService.class);
    private static final String BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models/";
    private static final Duration REQUEST_TIMEOUT = Duration.ofSeconds(18);

    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final String apiKey;
    private final String primaryModel;
    private final String fallbackModel;

    public GeminiClientService(
            ObjectMapper objectMapper,
            @Value("${app.ai.gemini.api-key:}") String apiKey,
            @Value("${app.ai.gemini.model:gemini-3.5-flash-lite}") String primaryModel,
            @Value("${app.ai.gemini.fallback-model:gemini-3-flash-preview}") String fallbackModel
    ) {
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(8)).build();
        this.apiKey = apiKey != null ? apiKey.trim() : "";
        this.primaryModel = (primaryModel != null && !primaryModel.isBlank())
                ? primaryModel.trim() : "gemini-3.5-flash-lite";
        this.fallbackModel = (fallbackModel != null && !fallbackModel.isBlank())
                ? fallbackModel.trim() : "gemini-3-flash-preview";
    }

    public boolean isConfigured() {
        return !apiKey.isBlank();
    }

    public String getPrimaryModel() {
        return primaryModel;
    }

    public String getFallbackModel() {
        return fallbackModel;
    }

    public record GeminiAction(
            String type,
            String label,
            String route,
            String environment,
            String theme,
            String currency,
            String subscriptionName,
            String provider,
            BigDecimal amount,
            String billingFrequency,
            String categorySlug
    ) {}

    public record GeminiHighlight(String label, String value) {}

    public record GeminiResult(
            String reply,
            List<String> toolsInvoked,
            List<GeminiHighlight> highlights,
            List<String> followUps,
            List<GeminiAction> actions,
            String modelUsed
    ) {}

    public record RawJsonResult(JsonNode root, String modelUsed) {}

    public Optional<GeminiResult> generate(String systemPrompt, String userPrompt) {
        Optional<RawJsonResult> raw = generateRawJson(systemPrompt, userPrompt);
        return raw.flatMap(r -> parseStructuredNode(r.root(), r.modelUsed()));
    }

    public Optional<RawJsonResult> generateRawJson(String systemPrompt, String userPrompt) {
        if (!isConfigured()) {
            return Optional.empty();
        }
        List<String> candidates = primaryModel.equals(fallbackModel)
                ? List.of(primaryModel)
                : List.of(primaryModel, fallbackModel);

        for (String model : candidates) {
            Optional<RawJsonResult> res = invokeModelRaw(model, systemPrompt, userPrompt);
            if (res.isPresent()) {
                return res;
            }
        }
        return Optional.empty();
    }

    private Optional<RawJsonResult> invokeModelRaw(String model, String systemPrompt, String userPrompt) {
        try {
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("system_instruction", Map.of(
                    "parts", List.of(Map.of("text", systemPrompt))
            ));
            body.put("contents", List.of(Map.of(
                    "role", "user",
                    "parts", List.of(Map.of("text", userPrompt))
            )));
            body.put("generationConfig", Map.of(
                    "temperature", 0.2,
                    "responseMimeType", "application/json"
            ));

            String jsonBody = objectMapper.writeValueAsString(body);
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(BASE_URL + model + ":generateContent"))
                    .timeout(REQUEST_TIMEOUT)
                    .header("Content-Type", "application/json")
                    .header("x-goog-api-key", apiKey)
                    .POST(HttpRequest.BodyPublishers.ofString(jsonBody))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                log.warn("Gemini model {} returned HTTP {}", model, response.statusCode());
                return Optional.empty();
            }

            JsonNode root = objectMapper.readTree(response.body());
            JsonNode parts = root.path("candidates").path(0).path("content").path("parts");
            if (!parts.isArray() || parts.isEmpty()) {
                return Optional.empty();
            }

            String rawText = parts.get(0).path("text").asText("");
            if (rawText.isBlank()) {
                return Optional.empty();
            }
            String cleaned = stripCodeFences(rawText.trim());
            return Optional.of(new RawJsonResult(objectMapper.readTree(cleaned), model));
        } catch (Exception ex) {
            log.warn("Gemini invocation failed for model {}: {}", model, ex.getMessage());
            return Optional.empty();
        }
    }

    Optional<GeminiResult> parseStructuredOutput(String rawText, String modelUsed) {
        if (rawText == null || rawText.isBlank()) {
            return Optional.empty();
        }
        String cleaned = stripCodeFences(rawText.trim());
        try {
            return parseStructuredNode(objectMapper.readTree(cleaned), modelUsed);
        } catch (Exception ex) {
            return Optional.of(new GeminiResult(cleaned, List.of("gemini_chat"), List.of(), List.of(), List.of(), modelUsed));
        }
    }

    private Optional<GeminiResult> parseStructuredNode(JsonNode node, String modelUsed) {
        try {
            String reply = node.path("reply").asText("").trim();
            if (reply.isEmpty()) {
                return Optional.empty();
            }

            List<String> tools = readStringArray(node.path("toolsInvoked"));
            List<String> followUps = readStringArray(node.path("followUps"));

            List<GeminiHighlight> highlights = new ArrayList<>();
            JsonNode hlNode = node.path("highlights");
            if (hlNode.isArray()) {
                for (JsonNode item : hlNode) {
                    String lbl = item.path("label").asText("").trim();
                    String val = item.path("value").asText("").trim();
                    if (!lbl.isEmpty() && !val.isEmpty()) {
                        highlights.add(new GeminiHighlight(lbl, val));
                    }
                }
            }

            List<GeminiAction> actions = new ArrayList<>();
            JsonNode actionsNode = node.path("actions");
            if (actionsNode.isArray()) {
                for (JsonNode act : actionsNode) {
                    parseAction(act).ifPresent(actions::add);
                }
            } else if (node.has("action") && node.path("action").isObject()) {
                parseAction(node.path("action")).ifPresent(actions::add);
            }

            return Optional.of(new GeminiResult(reply, tools, highlights, followUps, actions, modelUsed));
        } catch (Exception ignored) {
            return Optional.empty();
        }
    }

    private Optional<GeminiAction> parseAction(JsonNode act) {
        String type = act.path("type").asText("").trim().toUpperCase(Locale.ROOT);
        if (type.isEmpty() || "NONE".equals(type)) {
            return Optional.empty();
        }
        BigDecimal amount = null;
        if (act.hasNonNull("amount")) {
            try {
                amount = new BigDecimal(act.path("amount").asText());
            } catch (NumberFormatException ignored) {
                amount = null;
            }
        }
        return Optional.of(new GeminiAction(
                type,
                textOrNull(act, "label"),
                textOrNull(act, "route"),
                textOrNull(act, "environment"),
                textOrNull(act, "theme"),
                textOrNull(act, "currency"),
                textOrNull(act, "subscriptionName"),
                textOrNull(act, "provider"),
                amount,
                textOrNull(act, "billingFrequency"),
                textOrNull(act, "categorySlug")
        ));
    }

    private static List<String> readStringArray(JsonNode node) {
        if (!node.isArray()) return List.of();
        List<String> out = new ArrayList<>();
        for (JsonNode item : node) {
            String val = item.asText("").trim();
            if (!val.isEmpty()) out.add(val);
        }
        return out;
    }

    private static String textOrNull(JsonNode node, String field) {
        if (!node.hasNonNull(field)) return null;
        String v = node.path(field).asText("").trim();
        return v.isEmpty() ? null : v;
    }

    private static String stripCodeFences(String text) {
        if (!text.startsWith("```")) return text;
        int firstNewline = text.indexOf('\n');
        int lastFence = text.lastIndexOf("```");
        if (firstNewline >= 0 && lastFence > firstNewline) {
            return text.substring(firstNewline + 1, lastFence).trim();
        }
        return text;
    }
}

