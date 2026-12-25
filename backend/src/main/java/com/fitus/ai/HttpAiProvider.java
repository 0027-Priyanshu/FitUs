package com.fitus.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fitus.common.ApiException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * Provider-agnostic HTTP adapter supporting local Ollama and any OpenAI-compatible API.
 * Uses Java 21's built-in HttpClient with zero extra dependencies.
 */
@Component
public class HttpAiProvider implements AiProvider {

    private static final Logger log = LoggerFactory.getLogger(HttpAiProvider.class);

    private final AiProperties properties;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    public HttpAiProvider(AiProperties properties, ObjectMapper objectMapper) {
        this.properties = properties;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(Math.max(3, properties.getTimeoutSeconds())))
                .build();
    }

    @Override
    public boolean isConfigured() {
        return properties.isConfigured();
    }

    @Override
    public String providerName() {
        return properties.normalizedProvider();
    }

    @Override
    public String modelName() {
        return isConfigured() ? properties.getModel() : null;
    }

    @Override
    public ChatResult generateReply(String systemPrompt, List<ChatMessage> messages) {
        if (!isConfigured()) {
            throw new ApiException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "AI Provider Not Configured",
                    "Configure AI_PROVIDER (ollama or openai-compatible), AI_BASE_URL, AI_MODEL, and AI_API_KEY (if required) on the backend to enable chat.",
                    "ai-provider-unconfigured"
            );
        }

        String provider = properties.normalizedProvider();
        ApiException lastError = null;
        for (int attempt = 1; attempt <= 2; attempt++) {
            try {
                if ("ollama".equals(provider)) {
                    return callOllama(systemPrompt, messages);
                }
                return callOpenAiCompatible(systemPrompt, messages);
            } catch (ApiException ex) {
                lastError = ex;
                if (ex.getStatus() == HttpStatus.BAD_REQUEST || ex.getStatus() == HttpStatus.UNAUTHORIZED) {
                    throw ex;
                }
            } catch (Exception ex) {
                log.warn("AI provider {} call failed on attempt {}: {}", provider, attempt, ex.getMessage());
                lastError = new ApiException(
                        HttpStatus.BAD_GATEWAY,
                        "AI Provider Unavailable",
                        "The configured AI provider did not respond in time. Please try again.",
                        "ai-provider-error"
                );
            }
        }
        throw lastError != null ? lastError : new ApiException(
                HttpStatus.BAD_GATEWAY, "AI Provider Error", "Unable to generate AI response.", "ai-provider-error");
    }

    private ChatResult callOllama(String systemPrompt, List<ChatMessage> messages) throws Exception {
        String base = properties.getBaseUrl().replaceAll("/+$", "");
        List<Map<String, String>> payloadMessages = buildMessageList(systemPrompt, messages);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", properties.getModel());
        body.put("stream", false);
        body.put("messages", payloadMessages);

        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(base + "/api/chat"))
                .timeout(Duration.ofSeconds(Math.max(5, properties.getTimeoutSeconds())))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                .build();

        HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
        if (resp.statusCode() >= 400) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "AI Provider Error",
                    "Local Ollama provider returned HTTP " + resp.statusCode() + ".", "ai-provider-error");
        }
        JsonNode root = objectMapper.readTree(resp.body());
        String content = root.path("message").path("content").asText("");
        Integer promptTokens = root.has("prompt_eval_count") ? root.get("prompt_eval_count").asInt() : null;
        Integer completionTokens = root.has("eval_count") ? root.get("eval_count").asInt() : null;
        if (content.isBlank()) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Empty AI Response",
                    "The AI provider returned an empty reply.", "ai-empty-response");
        }
        return new ChatResult(content.trim(), "ollama", properties.getModel(), promptTokens, completionTokens);
    }

    private ChatResult callOpenAiCompatible(String systemPrompt, List<ChatMessage> messages) throws Exception {
        String base = properties.getBaseUrl().replaceAll("/+$", "");
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", properties.getModel());
        body.put("messages", buildMessageList(systemPrompt, messages));
        body.put("max_tokens", 800);

        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(base + "/v1/chat/completions"))
                .timeout(Duration.ofSeconds(Math.max(5, properties.getTimeoutSeconds())))
                .header("Content-Type", "application/json")
                .header("Authorization", "Bearer " + properties.getApiKey())
                .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                .build();

        HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
        if (resp.statusCode() >= 400) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "AI Provider Error",
                    "AI provider returned HTTP " + resp.statusCode() + ".", "ai-provider-error");
        }
        JsonNode root = objectMapper.readTree(resp.body());
        String content = root.path("choices").path(0).path("message").path("content").asText("");
        Integer promptTokens = root.path("usage").has("prompt_tokens") ? root.path("usage").get("prompt_tokens").asInt() : null;
        Integer completionTokens = root.path("usage").has("completion_tokens") ? root.path("usage").get("completion_tokens").asInt() : null;
        if (content.isBlank()) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "Empty AI Response",
                    "The AI provider returned an empty reply.", "ai-empty-response");
        }
        return new ChatResult(content.trim(), "openai-compatible", properties.getModel(), promptTokens, completionTokens);
    }

    private List<Map<String, String>> buildMessageList(String systemPrompt, List<ChatMessage> messages) {
        List<Map<String, String>> list = new ArrayList<>();
        list.add(Map.of("role", "system", "content", systemPrompt));
        for (ChatMessage m : messages) {
            list.add(Map.of("role", m.role().toLowerCase(), "content", m.content()));
        }
        return list;
    }
}
