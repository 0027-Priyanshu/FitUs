package com.fitus.exercise;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fitus.common.GlobalExceptionHandler;
import com.fitus.config.FitUsProperties;
import com.fitus.config.TimeConfig;
import com.fitus.security.CsrfOriginGuard;
import com.fitus.security.RateLimitFilter;
import com.fitus.security.RateLimitService;
import com.fitus.security.SecurityConfig;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(controllers = ExerciseController.class)
@Import({SecurityConfig.class, TimeConfig.class, RateLimitFilter.class, RateLimitService.class, CsrfOriginGuard.class, GlobalExceptionHandler.class})
@EnableConfigurationProperties(FitUsProperties.class)
@TestPropertySource(properties = {
        "fitus.jwt.secret=controller-test-secret-key-at-least-32-bytes-long",
        "fitus.jwt.issuer=https://api.fitus.app",
        "fitus.jwt.audience=fitus-clients",
        "fitus.jwt.access-expiration-seconds=900",
        "fitus.jwt.refresh-expiration-seconds=1209600",
        "fitus.auth.require-email-verification=true",
        "fitus.auth.refresh-cookie-name=fitus_refresh",
        "fitus.auth.refresh-cookie-secure=false",
        "fitus.auth.refresh-cookie-path=/api/v1/auth",
        "fitus.auth.verification-token-expiration-seconds=86400",
        "fitus.auth.password-reset-token-expiration-seconds=1800",
        "fitus.auth.rate-limit-max-attempts=100",
        "fitus.auth.rate-limit-window-seconds=60",
        "fitus.cors.allowed-origins[0]=http://localhost:5173",
        "fitus.mail.from=no-reply@fitus.local",
        "fitus.mail.frontend-base-url=http://localhost:5173"
})
class ExerciseControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private ExerciseService exerciseService;

    @Test
    void unauthenticatedExercisesRequest_returns401() throws Exception {
        mockMvc.perform(get("/api/v1/exercises"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.title").value("Unauthorized"));
    }

    @Test
    void authenticatedSearch_returnsPaginatedResponse() throws Exception {
        when(exerciseService.searchExercises(any(), any(), any(), any(), any(), anyInt(), anyInt()))
                .thenReturn(new ExerciseDtos.PageResponse<>(List.of(), 0, 20, 0, 0));

        mockMvc.perform(get("/api/v1/exercises").with(jwt()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items").isArray())
                .andExpect(jsonPath("$.page").value(0));
    }

    @Test
    void createInvalidExercise_returns400ValidationError() throws Exception {
        mockMvc.perform(post("/api/v1/exercises")
                        .with(jwt())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"A\",\"category\":\"BAD\",\"equipment\":\"BARBELL\",\"difficulty\":\"BEGINNER\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.title").value("Validation Failed"));
    }

    @Test
    void createValidExercise_returns201() throws Exception {
        UUID id = UUID.randomUUID();
        Instant now = Instant.parse("2026-12-24T12:00:00Z");
        when(exerciseService.createCustomExercise(any())).thenReturn(new ExerciseDtos.ExerciseDetailResponse(
                id, null, "Custom Press", null, null, null, "STRENGTH", "DUMBBELL", "BEGINNER",
                "Push", "WEIGHT_REPS", new BigDecimal("5.00"), null, "USER_CREATED", "Private",
                false, List.of("chest"), List.of(), now, now));

        mockMvc.perform(post("/api/v1/exercises")
                        .with(jwt())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Custom Press\",\"category\":\"STRENGTH\",\"equipment\":\"DUMBBELL\",\"difficulty\":\"BEGINNER\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(id.toString()))
                .andExpect(jsonPath("$.isSystem").value(false));
    }

    @Test
    void archiveExercise_returns204() throws Exception {
        mockMvc.perform(delete("/api/v1/exercises/" + UUID.randomUUID()).with(jwt()))
                .andExpect(status().isNoContent());
    }
}
