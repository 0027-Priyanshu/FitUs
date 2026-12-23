package com.fitus.web;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fitus.auth.AuthController;
import com.fitus.auth.AuthService;
import com.fitus.common.ApiException;
import com.fitus.common.GlobalExceptionHandler;
import com.fitus.config.FitUsProperties;
import com.fitus.config.TimeConfig;
import com.fitus.goal.GoalController;
import com.fitus.goal.GoalResponse;
import com.fitus.goal.GoalService;
import com.fitus.profile.ProfileController;
import com.fitus.profile.ProfileResponse;
import com.fitus.profile.ProfileService;
import com.fitus.security.CsrfOriginGuard;
import com.fitus.security.RateLimitFilter;
import com.fitus.security.RateLimitService;
import com.fitus.security.SecurityConfig;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(controllers = {AuthController.class, ProfileController.class, GoalController.class})
@Import({SecurityConfig.class, TimeConfig.class, RateLimitFilter.class, RateLimitService.class, CsrfOriginGuard.class, GlobalExceptionHandler.class})
@EnableConfigurationProperties(FitUsProperties.class)
@TestPropertySource(properties = {
        "fitus.jwt.secret=controller-test-secret-key-at-least-32-bytes-long",
        "fitus.jwt.issuer=fitus-api",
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
class ControllerSecurityTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private AuthService authService;

    @MockitoBean
    private ProfileService profileService;

    @MockitoBean
    private GoalService goalService;

    @Test
    void unauthenticatedProfileRequest_returns401ProblemDetail() throws Exception {
        mockMvc.perform(get("/api/v1/profiles/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.title").value("Unauthorized"));
    }

    @Test
    void unauthenticatedGoalsRequest_returns401ProblemDetail() throws Exception {
        mockMvc.perform(get("/api/v1/goals"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.title").value("Unauthorized"));
    }

    @Test
    void registerWithInvalidPayload_returns400ValidationErrors() throws Exception {
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"displayName\":\"A\",\"email\":\"bad\",\"password\":\"short\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.title").value("Validation Failed"))
                .andExpect(jsonPath("$.errors").isArray());
    }

    @Test
    void authenticatedProfileGet_returns200() throws Exception {
        UUID userId = UUID.randomUUID();
        Instant now = Instant.parse("2026-12-23T12:00:00Z");
        when(profileService.getMyProfile()).thenReturn(new ProfileResponse(
                userId, "Aarav", null, null, null, new BigDecimal("178.00"), new BigDecimal("74.60"),
                "MODERATE", "INTERMEDIATE", "Commercial Gym", "METRIC", "Asia/Kolkata", "DARK",
                (short) 5, "{}", now, now, now));

        mockMvc.perform(get("/api/v1/profiles/me").with(jwt()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.displayName").value("Aarav"));
    }

    @Test
    void weightHistoryInvalidPayload_returns400() throws Exception {
        mockMvc.perform(post("/api/v1/profiles/me/weight-history")
                        .with(jwt())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"weight\":5,\"unit\":\"KG\",\"recordedDate\":\"2099-01-01\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.title").value("Validation Failed"));
    }

    @Test
    void createGoalValidPayload_returns201() throws Exception {
        UUID goalId = UUID.randomUUID();
        Instant now = Instant.parse("2026-12-23T12:00:00Z");
        when(goalService.createGoal(any())).thenReturn(new GoalResponse(
                goalId, "MUSCLE_BUILDING", "Lean Bulk", new BigDecimal("74.60"),
                new BigDecimal("78.00"), new BigDecimal("0.30"), (short) 5,
                LocalDate.of(2027, 4, 1), 2500, 150, 280, 75, 3000,
                "ACTIVE", true, now, now));

        mockMvc.perform(post("/api/v1/goals")
                        .with(jwt())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"goalType\":\"MUSCLE_BUILDING\",\"title\":\"Lean Bulk\",\"targetWeightKg\":78.0}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(goalId.toString()))
                .andExpect(jsonPath("$.status").value("ACTIVE"));
    }

    @Test
    void getGoalNotOwned_returns404ProblemDetail() throws Exception {
        UUID goalId = UUID.randomUUID();
        when(goalService.getMyGoal(goalId)).thenThrow(
                new ApiException(HttpStatus.NOT_FOUND, "Goal Not Found", "Fitness goal could not be found.", "goal-not-found"));

        mockMvc.perform(get("/api/v1/goals/" + goalId).with(jwt()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.title").value("Goal Not Found"));
    }

    @Test
    void refreshWithoutCsrfHeader_returns403ProblemDetail() throws Exception {
        mockMvc.perform(post("/api/v1/auth/refresh"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.title").value("CSRF Check Failed"));
    }

    @Test
    void refreshWithDisallowedOrigin_returns403() throws Exception {
        mockMvc.perform(post("/api/v1/auth/refresh")
                        .header("X-Requested-With", "fitus-web")
                        .header("Origin", "https://evil.example"))
                .andExpect(status().isForbidden());
    }

    @Test
    void loginSetsHttpOnlySameSiteRefreshCookie() throws Exception {
        UUID userId = UUID.randomUUID();
        Instant now = Instant.parse("2026-12-23T12:00:00Z");
        com.fitus.auth.AuthDtos.TokenResponse tokenRes = new com.fitus.auth.AuthDtos.TokenResponse(
                "jwt-access",
                now.plusSeconds(900),
                900,
                "Bearer",
                null,
                new com.fitus.auth.AuthDtos.AuthUserSummary(userId, "aarav@example.com", "USER", true, "Aarav", true)
        );
        when(authService.login(any(), any(), org.mockito.ArgumentMatchers.eq(false)))
                .thenReturn(new AuthService.SessionResult(tokenRes, "opaque-refresh-token"));

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"aarav@example.com\",\"password\":\"StrongPass123\"}"))
                .andExpect(status().isOk())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.header()
                        .string("Set-Cookie", org.hamcrest.Matchers.allOf(
                                org.hamcrest.Matchers.containsString("fitus_refresh="),
                                org.hamcrest.Matchers.containsString("HttpOnly"),
                                org.hamcrest.Matchers.containsString("SameSite=Lax"),
                                org.hamcrest.Matchers.containsString("Path=/api/v1/auth")
                        )))
                .andExpect(jsonPath("$.refreshToken").doesNotExist());
    }
}
