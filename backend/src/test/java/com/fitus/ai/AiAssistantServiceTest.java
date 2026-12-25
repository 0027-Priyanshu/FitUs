package com.fitus.ai;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.fitus.ai.AiDtos.SendMessageRequest;
import com.fitus.common.ApiException;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

class AiAssistantServiceTest {

    private static final Instant NOW = Instant.parse("2026-12-25T12:00:00Z");

    private UUID userId;
    private AiConversationRepository convRepo;
    private AiMessageRepository msgRepo;
    private UserContextService contextService;
    private AiProvider provider;
    private AiProperties props;
    private AiAssistantService service;

    @BeforeEach
    void setUp() {
        userId = UUID.randomUUID();
        Jwt jwt = Jwt.withTokenValue("test").header("alg", "HS256").subject(userId.toString()).build();
        SecurityContextHolder.getContext().setAuthentication(new JwtAuthenticationToken(jwt));

        convRepo = mock(AiConversationRepository.class);
        msgRepo = mock(AiMessageRepository.class);
        contextService = mock(UserContextService.class);
        provider = mock(AiProvider.class);
        props = new AiProperties();
        props.setRateLimitPerMinute(2);
        service = new AiAssistantService(convRepo, msgRepo, contextService, provider, props, Clock.fixed(NOW, ZoneOffset.UTC));
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void unconfiguredProvider_reportsFalseStatusAndRejectsMessageWith503() {
        when(provider.isConfigured()).thenReturn(false);
        when(provider.providerName()).thenReturn("none");
        when(provider.modelName()).thenReturn(null);

        var status = service.getStatus();
        assertThat(status.configured()).isFalse();

        UUID convId = UUID.randomUUID();
        when(convRepo.findByIdAndUserIdAndDeletedAtIsNull(convId, userId))
                .thenReturn(Optional.of(new AiConversation(convId, userId, "Chat", NOW)));

        assertThatThrownBy(() -> service.sendMessage(convId, new SendMessageRequest("Hello")))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
    }

    @Test
    void getConversation_rejectsCrossUserWith404() {
        UUID foreignId = UUID.randomUUID();
        when(convRepo.findByIdAndUserIdAndDeletedAtIsNull(foreignId, userId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.getConversation(foreignId))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void sendMessage_persistsUserAndAssistantMessagesWithTokensAndEnforcesRateLimit() {
        UUID convId = UUID.randomUUID();
        AiConversation conv = new AiConversation(convId, userId, "New Conversation", NOW);
        when(convRepo.findByIdAndUserIdAndDeletedAtIsNull(convId, userId)).thenReturn(Optional.of(conv));
        when(convRepo.save(any(AiConversation.class))).thenAnswer(i -> i.getArgument(0));
        when(msgRepo.save(any(AiMessage.class))).thenAnswer(i -> i.getArgument(0));
        when(msgRepo.findByConversationIdOrderByCreatedAtAsc(convId)).thenReturn(List.of());
        when(contextService.buildContextSummary(userId)).thenReturn("USER_FITNESS_CONTEXT: workouts=3");
        when(provider.isConfigured()).thenReturn(true);
        when(provider.generateReply(anyString(), anyList()))
                .thenReturn(new AiProvider.ChatResult("Focus on progressive overload.", "ollama", "llama3.2", 42, 18));

        var res1 = service.sendMessage(convId, new SendMessageRequest("Suggest my workout"));
        assertThat(res1.usedFitUsContext()).isTrue();
        assertThat(res1.assistantMessage().content()).isEqualTo("Focus on progressive overload.");
        assertThat(res1.assistantMessage().promptTokens()).isEqualTo(42);
        assertThat(res1.assistantMessage().completionTokens()).isEqualTo(18);
        assertThat(conv.getTitle()).isEqualTo("Suggest my workout");

        // Second call allowed (limit=2)
        service.sendMessage(convId, new SendMessageRequest("Second question"));

        // Third call within same minute -> 429 Too Many Requests
        assertThatThrownBy(() -> service.sendMessage(convId, new SendMessageRequest("Third")))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.TOO_MANY_REQUESTS);
    }

    @Test
    void sendMessage_rejectsOversizedInputWith400() {
        UUID convId = UUID.randomUUID();
        when(convRepo.findByIdAndUserIdAndDeletedAtIsNull(convId, userId))
                .thenReturn(Optional.of(new AiConversation(convId, userId, "Chat", NOW)));
        props.setMaxInputChars(20);

        assertThatThrownBy(() -> service.sendMessage(convId, new SendMessageRequest("A message way longer than twenty characters")))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void openAiCompatibleWithoutApiKey_isNotConfigured() {
        AiProperties p = new AiProperties();
        p.setProvider("openai-compatible");
        p.setBaseUrl("https://api.openai.com");
        p.setModel("gpt-4o-mini");
        p.setApiKey("");
        assertThat(p.isConfigured()).isFalse();

        p.setApiKey("test-key-present");
        assertThat(p.isConfigured()).isTrue();
    }

    @Test
    void httpAiProvider_whenUnconfigured_throws503WithoutCallingNetwork() {
        AiProperties p = new AiProperties();
        p.setProvider("none");
        HttpAiProvider httpProvider = new HttpAiProvider(p, new com.fasterxml.jackson.databind.ObjectMapper());

        assertThat(httpProvider.isConfigured()).isFalse();
        assertThatThrownBy(() -> httpProvider.generateReply("system", List.of(new AiProvider.ChatMessage("USER", "hi"))))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
    }
}
