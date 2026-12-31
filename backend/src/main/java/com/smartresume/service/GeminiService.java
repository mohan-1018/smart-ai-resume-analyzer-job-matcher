package com.smartresume.service;

import com.google.gson.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.*;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;

/**
 * Thin wrapper around the Gemini REST API.
 *
 * Design rules (they exist to keep resume analysis fast and predictable):
 *  - ONE AI request per resume. Nothing calls the model once per section.
 *  - Each configured model is tried ONCE - no retry loops. The previous version retried
 *    3x per URL with 90s timeouts and could keep a single upload alive for minutes.
 *  - Auth/quota failures open a circuit breaker so a doomed call is not repeated for
 *    every resume in the session.
 *  - The API key never leaves the server.
 */
@Service
public class GeminiService {

    private static final Logger logger = LoggerFactory.getLogger(GeminiService.class);

    /** Thrown when AI cannot be used. The message is safe to show to a user. */
    public static class AiUnavailableException extends IllegalStateException {
        public AiUnavailableException(String message) { super(message); }
        public AiUnavailableException(String message, Throwable cause) { super(message, cause); }
    }

    public static class ProviderException extends AiUnavailableException {
        private final int status;
        private final String providerCode;
        private final String retryAfter;

        public ProviderException(int status, String providerCode, String retryAfter, String message) {
            super(message);
            this.status = status;
            this.providerCode = providerCode;
            this.retryAfter = retryAfter;
        }

        public int getStatus() { return status; }
        public String getProviderCode() { return providerCode; }
        public String getRetryAfter() { return retryAfter; }
    }

    private final String apiKey;
    private final List<String> candidateUrls = new ArrayList<>();
    private final Duration requestTimeout;
    private final long cooldownMillis;
    private final HttpClient httpClient = HttpClient.newBuilder()
        .connectTimeout(Duration.ofSeconds(10))
        .followRedirects(HttpClient.Redirect.NORMAL)
        .build();

    /** Epoch millis until which AI calls are skipped after an auth/quota failure. */
    private volatile long aiDisabledUntil = 0L;
    private volatile String lastFailureReason = null;

    public GeminiService(
            @Value("${GEMINI_API_KEY:${gemini.api.key:}}") String apiKey,
            @Value("${gemini.api.url:}") String apiUrl,
            @Value("${gemini.api.fallback.url:}") String fallbackApiUrl,
            @Value("${gemini.api.timeout.seconds:30}") long timeoutSeconds,
            @Value("${gemini.api.cooldown.seconds:300}") long cooldownSeconds) {
        this.apiKey = apiKey == null ? "" : apiKey.trim();
        if (apiUrl != null && !apiUrl.isBlank()) candidateUrls.add(apiUrl.trim());
        if (fallbackApiUrl != null && !fallbackApiUrl.isBlank()) candidateUrls.add(fallbackApiUrl.trim());
        this.requestTimeout = Duration.ofSeconds(Math.max(5, timeoutSeconds));
        this.cooldownMillis = Math.max(0, cooldownSeconds) * 1000L;
        if (this.apiKey.isEmpty()) {
            logger.warn("GEMINI_API_KEY is not set - the backend runs in deterministic (no-AI) mode.");
        }
    }

    /** True when an AI call has a chance of succeeding right now. */
    public boolean isAvailable() {
        return !apiKey.isEmpty() && System.currentTimeMillis() >= aiDisabledUntil;
    }

    /** Human readable reason why AI is unavailable (never contains the key). */
    public String getUnavailableReason() {
        if (apiKey.isEmpty()) return "No Gemini API key configured on the server.";
        if (System.currentTimeMillis() < aiDisabledUntil) {
            return lastFailureReason != null ? lastFailureReason : "AI provider temporarily unavailable.";
        }
        return null;
    }

    public String callGemini(String prompt) throws Exception {
        return generate(prompt, null, null, false);
    }

    public String callGeminiJson(String prompt) throws Exception {
        return generate(prompt, null, null, true);
    }

    public String analyze(String prompt, String base64, String mimeType) throws Exception {
        return generate(prompt, base64, mimeType, true);
    }


    private String generate(String prompt, String base64, String mimeType, boolean json) throws Exception {
        if (apiKey.isEmpty()) {
            throw new AiUnavailableException("AI analysis is not configured on the server (missing API key).");
        }
        if (System.currentTimeMillis() < aiDisabledUntil) {
            throw new AiUnavailableException(getUnavailableReason());
        }
        if (candidateUrls.isEmpty()) {
            throw new AiUnavailableException("No AI model endpoint configured on the server.");
        }

        JsonObject body = buildBody(prompt, base64, mimeType, json);
        logger.info("AI REQUEST provider=Google Gemini payloadType={} attemptedModels={}",
            base64 == null ? "text" : mimeType, candidateUrls.size());

        AiUnavailableException lastFailure = null;
        for (String url : candidateUrls) {
            if (System.currentTimeMillis() < aiDisabledUntil) {
                throw new AiUnavailableException(getUnavailableReason());
            }
            try {
                String text = sendOnce(body, url);
                logger.info("AI analysis completed using model {}", modelNameOf(url));
                return text;
            } catch (ProviderException e) {
                // Rate limit (429): stop immediately, do not hammer other models.
                lastFailure = e;
                break;
            } catch (AiUnavailableException e) {
                if (System.currentTimeMillis() < aiDisabledUntil) {
                    // Circuit open due to invalid key / unauthenticated: stop immediately.
                    lastFailure = e;
                    break;
                }
                // Timeout or network glitch on this model: try next candidate model.
                logger.warn("AI model {} unavailable: {}", modelNameOf(url), e.getMessage());
                lastFailure = e;
            } catch (Exception e) {
                // Model not found / transient failure: try the next configured model.
                logger.warn("AI model {} failed: {}", modelNameOf(url), e.getMessage());
                lastFailure = new AiUnavailableException(
                    "AI model " + modelNameOf(url) + " is unavailable (" + e.getMessage() + ").", e);
            }
        }
        throw lastFailure != null ? lastFailure
            : new AiUnavailableException("AI analysis could not be completed. Please try again.");
    }

    private JsonObject buildBody(String prompt, String base64, String mimeType, boolean json) {
        JsonArray parts = new JsonArray();
        JsonObject text = new JsonObject();
        text.addProperty("text", prompt);
        parts.add(text);
        if (base64 != null) {
            JsonObject inline = new JsonObject();
            inline.addProperty("data", base64);
            inline.addProperty("mimeType", mimeType);
            JsonObject attachment = new JsonObject();
            attachment.add("inlineData", inline);
            parts.add(attachment);
        }
        JsonObject content = new JsonObject();
        content.add("parts", parts);
        JsonArray contents = new JsonArray();
        contents.add(content);
        JsonObject body = new JsonObject();
        body.add("contents", contents);
        JsonObject config = new JsonObject();
        config.addProperty("temperature", 0);
        if (json) config.addProperty("responseMimeType", "application/json");
        body.add("generationConfig", config);
        return body;
    }

    /** Exactly one HTTP request. No retries. */
    private String sendOnce(JsonObject body, String url) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(URI.create(url))
            .header("Content-Type", "application/json")
            .header("x-goog-api-key", apiKey)
            .timeout(requestTimeout)
            .POST(HttpRequest.BodyPublishers.ofString(body.toString()))
            .build();

        HttpResponse<String> response;
        try {
            response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        } catch (java.net.http.HttpTimeoutException e) {
            throw new AiUnavailableException("Analysis took too long while waiting for the AI provider.", e);
        } catch (java.io.IOException e) {
            throw new AiUnavailableException("Could not reach the AI provider. Please try again.", e);
        }

        int status = response.statusCode();
        String providerMessage = extractProviderMessage(response.body());
        String providerCode = extractProviderCode(response.body());
        String retryAfter = response.headers().firstValue("Retry-After").orElse("none");
        logger.info("AI RESPONSE model={} status={} code={} retryAfter={} message={}",
            modelNameOf(url), status, providerCode == null ? "none" : providerCode,
            retryAfter, providerMessage == null ? "none" : providerMessage);
        if (status == 200) {
            return parseResponse(response.body());
        }

        if (status == 401 || status == 403 || (status == 400 && isApiKeyProblem(response.body()))) {
            openCircuit("AI provider rejected the server API key (code=API_KEY_INVALID). Ensure GEMINI_API_KEY is a valid Google AI Studio key starting with 'AIzaSy'.");
            throw new AiUnavailableException(lastFailureReason);
        }
        if (status == 429) {
            String reason = "AI provider rate limit reached"
                + (providerMessage == null ? "." : ": " + providerMessage);
            openCircuit(reason);
            throw new ProviderException(status, providerCode, retryAfter, reason);
        }
        throw new IllegalStateException("HTTP " + status + (providerMessage == null ? "" : " - " + providerMessage));
    }

    private void openCircuit(String reason) {
        this.lastFailureReason = reason;
        this.aiDisabledUntil = System.currentTimeMillis() + cooldownMillis;
        logger.warn("AI circuit breaker opened for {}s: {}", cooldownMillis / 1000, reason);
    }

    private boolean isApiKeyProblem(String responseBody) {
        if (responseBody == null) return false;
        String lower = responseBody.toLowerCase();
        return lower.contains("api_key_invalid") || lower.contains("api key not valid")
            || lower.contains("unauthenticated") || lower.contains("permission_denied");
    }

    private String extractProviderMessage(String responseBody) {
        if (responseBody == null || responseBody.isBlank()) return null;
        try {
            JsonObject root = JsonParser.parseString(responseBody).getAsJsonObject();
            if (root.has("error") && root.get("error").isJsonObject()) {
                JsonObject error = root.getAsJsonObject("error");
                if (error.has("message")) {
                    String message = error.get("message").getAsString();
                    return message.length() > 200 ? message.substring(0, 200) : message;
                }
            }
        } catch (RuntimeException ignored) {
            // Not JSON - fall through
        }
        return null;
    }

    private String extractProviderCode(String responseBody) {
        if (responseBody == null || responseBody.isBlank()) return null;
        try {
            JsonObject root = JsonParser.parseString(responseBody).getAsJsonObject();
            if (root.has("error") && root.get("error").isJsonObject()) {
                JsonObject error = root.getAsJsonObject("error");
                if (error.has("status")) return error.get("status").getAsString();
                if (error.has("code")) return error.get("code").getAsString();
            }
        } catch (RuntimeException ignored) {
            // Not JSON - the HTTP status remains the authoritative provider signal.
        }
        return null;
    }

    private String modelNameOf(String url) {
        int index = url.indexOf("/models/");
        if (index < 0) return url;
        String rest = url.substring(index + "/models/".length());
        int colon = rest.indexOf(':');
        return colon < 0 ? rest : rest.substring(0, colon);
    }

    private String parseResponse(String responseBody) {
        try {
            JsonObject root = JsonParser.parseString(responseBody).getAsJsonObject();
            if (!root.has("candidates") || !root.get("candidates").isJsonArray()
                || root.getAsJsonArray("candidates").isEmpty()) {
                throw new IllegalStateException("AI provider returned no candidates.");
            }
            JsonObject candidate = root.getAsJsonArray("candidates").get(0).getAsJsonObject();
            StringBuilder output = new StringBuilder();
            if (candidate.has("content") && candidate.get("content").isJsonObject()) {
                JsonObject content = candidate.getAsJsonObject("content");
                if (content.has("parts") && content.get("parts").isJsonArray()) {
                    for (JsonElement element : content.getAsJsonArray("parts")) {
                        if (!element.isJsonObject()) continue;
                        JsonObject part = element.getAsJsonObject();
                        if (part.has("text") && !(part.has("thought") && part.get("thought").getAsBoolean())) {
                            output.append(part.get("text").getAsString());
                        }
                    }
                    if (output.toString().isBlank()) {
                        for (JsonElement element : content.getAsJsonArray("parts")) {
                            if (!element.isJsonObject()) continue;
                            JsonObject part = element.getAsJsonObject();
                            if (part.has("text")) {
                                output.append(part.get("text").getAsString());
                            }
                        }
                    }
                }
            }
            if (output.toString().isBlank()) throw new IllegalStateException("AI provider returned an empty response.");
            return output.toString();
        } catch (RuntimeException e) {
            logger.warn("Response parse error: {}", e.getMessage());
            throw new IllegalStateException("Invalid or incomplete AI response: " + e.getMessage());
        }
    }
}