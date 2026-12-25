package com.fitus.ai;

import com.fitus.ai.AiDtos.AiConversationDetailResponse;
import com.fitus.ai.AiDtos.AiConversationSummaryResponse;
import com.fitus.ai.AiDtos.AiStatusResponse;
import com.fitus.ai.AiDtos.CreateConversationRequest;
import com.fitus.ai.AiDtos.RenameConversationRequest;
import com.fitus.ai.AiDtos.SendMessageRequest;
import com.fitus.ai.AiDtos.SendMessageResponse;
import com.fitus.common.PageResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/ai")
@Tag(name = "AI Fitness Assistant", description = "Provider-agnostic personalized fitness assistant and conversations")
public class AiAssistantController {

    private final AiAssistantService service;

    public AiAssistantController(AiAssistantService service) {
        this.service = service;
    }

    @GetMapping("/status")
    @Operation(summary = "Check whether an AI provider is configured (exposes no credentials)")
    public ResponseEntity<AiStatusResponse> getStatus() {
        return ResponseEntity.ok(service.getStatus());
    }

    @PostMapping("/conversations")
    @Operation(summary = "Start a new AI assistant conversation")
    public ResponseEntity<AiConversationSummaryResponse> createConversation(
            @Valid @RequestBody(required = false) CreateConversationRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.createConversation(request));
    }

    @GetMapping("/conversations")
    @Operation(summary = "List authenticated user's conversations")
    public ResponseEntity<PageResponse<AiConversationSummaryResponse>> listConversations(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(service.listConversations(page, size));
    }

    @GetMapping("/conversations/{id}")
    @Operation(summary = "Get conversation detail and message history")
    public ResponseEntity<AiConversationDetailResponse> getConversation(@PathVariable UUID id) {
        return ResponseEntity.ok(service.getConversation(id));
    }

    @PatchMapping("/conversations/{id}")
    @Operation(summary = "Rename a conversation")
    public ResponseEntity<AiConversationSummaryResponse> renameConversation(
            @PathVariable UUID id,
            @Valid @RequestBody RenameConversationRequest request
    ) {
        return ResponseEntity.ok(service.renameConversation(id, request));
    }

    @DeleteMapping("/conversations/{id}")
    @Operation(summary = "Soft-delete a conversation")
    public ResponseEntity<Void> deleteConversation(@PathVariable UUID id) {
        service.deleteConversation(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/conversations/{id}/messages")
    @Operation(summary = "Send a message to the AI assistant using bounded FitUs user context")
    public ResponseEntity<SendMessageResponse> sendMessage(
            @PathVariable UUID id,
            @Valid @RequestBody SendMessageRequest request
    ) {
        return ResponseEntity.ok(service.sendMessage(id, request));
    }
}
