package com.fitus.ai;

import java.util.List;

public interface AiProvider {

    record ChatMessage(String role, String content) {}

    record ChatResult(
            String content,
            String provider,
            String model,
            Integer promptTokens,
            Integer completionTokens
    ) {}

    boolean isConfigured();

    String providerName();

    String modelName();

    ChatResult generateReply(String systemPrompt, List<ChatMessage> messages);
}
