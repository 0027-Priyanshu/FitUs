package com.fitus.ai;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class AiDtos {

    private AiDtos() {}

    public record AiStatusResponse(
            boolean configured,
            String provider,
            String model,
            String message
    ) {}

    public record CreateConversationRequest(
            @Size(max = 120)
            String title
    ) {}

    public record RenameConversationRequest(
            @NotBlank @Size(min = 1, max = 120)
            String title
    ) {}

    public record SendMessageRequest(
            @NotBlank(message = "Message cannot be empty")
            @Size(min = 1, max = 2000, message = "Message must be between 1 and 2000 characters")
            String content
    ) {}

    public record AiConversationSummaryResponse(
            UUID id,
            String title,
            Instant createdAt,
            Instant updatedAt
    ) {}

    public record AiMessageResponse(
            UUID id,
            String role,
            String content,
            String provider,
            String model,
            Integer promptTokens,
            Integer completionTokens,
            Instant createdAt
    ) {}

    public record AiConversationDetailResponse(
            UUID id,
            String title,
            Instant createdAt,
            Instant updatedAt,
            List<AiMessageResponse> messages
    ) {}

    public record SendMessageResponse(
            AiMessageResponse userMessage,
            AiMessageResponse assistantMessage,
            boolean usedFitUsContext
    ) {}
}
