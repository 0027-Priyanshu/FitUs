package com.fitus.ai;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Component
@ConfigurationProperties(prefix = "fitus.ai")
public class AiProperties {

    private String provider = "none";
    private String baseUrl = "http://localhost:11434";
    private String model = "llama3.2";
    private String apiKey = "";
    private int timeoutSeconds = 30;
    private int rateLimitPerMinute = 10;
    private int maxInputChars = 2000;
    private int maxContextMessages = 12;

    public String getProvider() { return provider; }
    public void setProvider(String provider) { this.provider = provider; }
    public String getBaseUrl() { return baseUrl; }
    public void setBaseUrl(String baseUrl) { this.baseUrl = baseUrl; }
    public String getModel() { return model; }
    public void setModel(String model) { this.model = model; }
    public String getApiKey() { return apiKey; }
    public void setApiKey(String apiKey) { this.apiKey = apiKey; }
    public int getTimeoutSeconds() { return timeoutSeconds; }
    public void setTimeoutSeconds(int timeoutSeconds) { this.timeoutSeconds = timeoutSeconds; }
    public int getRateLimitPerMinute() { return rateLimitPerMinute; }
    public void setRateLimitPerMinute(int rateLimitPerMinute) { this.rateLimitPerMinute = rateLimitPerMinute; }
    public int getMaxInputChars() { return maxInputChars; }
    public void setMaxInputChars(int maxInputChars) { this.maxInputChars = maxInputChars; }
    public int getMaxContextMessages() { return maxContextMessages; }
    public void setMaxContextMessages(int maxContextMessages) { this.maxContextMessages = maxContextMessages; }

    public boolean isConfigured() {
        String p = normalizedProvider();
        if ("ollama".equals(p)) {
            return baseUrl != null && !baseUrl.isBlank() && model != null && !model.isBlank();
        }
        if ("openai-compatible".equals(p)) {
            return baseUrl != null && !baseUrl.isBlank()
                    && model != null && !model.isBlank()
                    && apiKey != null && !apiKey.isBlank();
        }
        return false;
    }

    public String normalizedProvider() {
        return provider == null ? "none" : provider.trim().toLowerCase();
    }
}
