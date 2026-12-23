package com.fitus.goal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fitus.common.ApiException;
import com.fitus.common.AuditLogService;
import com.fitus.profile.UserProfileRepository;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

class GoalServiceTest {

    private static final Instant NOW = Instant.parse("2026-12-23T12:00:00Z");

    private UUID userId;
    private FitnessGoalRepository goalRepository;
    private UserProfileRepository profileRepository;
    private AuditLogService auditLogService;
    private GoalService goalService;

    @BeforeEach
    void setUp() {
        userId = UUID.randomUUID();
        Jwt jwt = Jwt.withTokenValue("test")
                .header("alg", "HS256")
                .subject(userId.toString())
                .build();
        SecurityContextHolder.getContext().setAuthentication(new JwtAuthenticationToken(jwt));

        goalRepository = mock(FitnessGoalRepository.class);
        profileRepository = mock(UserProfileRepository.class);
        auditLogService = mock(AuditLogService.class);
        when(profileRepository.findById(userId)).thenReturn(Optional.empty());

        goalService = new GoalService(
                goalRepository,
                profileRepository,
                auditLogService,
                Clock.fixed(NOW, ZoneOffset.UTC)
        );
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void createGoal_deactivatesPreviousActiveGoalAndSavesActive() {
        when(goalRepository.save(any(FitnessGoal.class))).thenAnswer(inv -> inv.getArgument(0));

        CreateGoalRequest req = new CreateGoalRequest(
                "MUSCLE_BUILDING", "Lean Bulk", new BigDecimal("74.6"), new BigDecimal("78.0"),
                new BigDecimal("0.3"), (short) 5, LocalDate.of(2027, 4, 1),
                2500, 150, 280, 75, 3000);

        GoalResponse res = goalService.createGoal(req);

        verify(goalRepository).deactivateActiveForUser(userId, "PAUSED", NOW);
        assertThat(res.status()).isEqualTo("ACTIVE");
        assertThat(res.isActive()).isTrue();
        assertThat(res.targetWeightKg()).isEqualByComparingTo("78.00");
        verify(auditLogService).record(eq(userId), eq("GOAL_CREATED"), eq("fitness_goals"), eq(res.id()), any());
    }

    @Test
    void getMyGoal_returns404WhenNotOwnedByAuthenticatedUser() {
        UUID otherGoalId = UUID.randomUUID();
        when(goalRepository.findByIdAndUserId(otherGoalId, userId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> goalService.getMyGoal(otherGoalId))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void updateGoal_syncsStatusAchievedToInactive() {
        UUID goalId = UUID.randomUUID();
        FitnessGoal existing = new FitnessGoal(
                goalId, userId, "WEIGHT_LOSS", "Cut", new BigDecimal("80.00"),
                new BigDecimal("75.00"), null, (short) 4, LocalDate.of(2027, 2, 1),
                2000, 140, 200, 60, 3000, NOW);
        when(goalRepository.findByIdAndUserId(goalId, userId)).thenReturn(Optional.of(existing));
        when(goalRepository.save(any(FitnessGoal.class))).thenAnswer(inv -> inv.getArgument(0));

        UpdateGoalRequest req = new UpdateGoalRequest(
                null, null, null, null, null, null, null,
                null, null, null, null, null, "ACHIEVED", null);

        GoalResponse res = goalService.updateGoal(goalId, req);

        assertThat(res.status()).isEqualTo("ACHIEVED");
        assertThat(res.isActive()).isFalse();
        verify(auditLogService).record(eq(userId), eq("GOAL_UPDATED"), eq("fitness_goals"), eq(goalId), any());
    }

    @Test
    void createGoal_rejectsPastTargetDate() {
        CreateGoalRequest req = new CreateGoalRequest(
                "GENERAL_FITNESS", "Test", null, null, null, (short) 4,
                LocalDate.of(2026, 12, 20), null, null, null, null, null);

        assertThatThrownBy(() -> goalService.createGoal(req))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void updateGoal_reactivatingPausedGoalDeactivatesOtherActiveGoal() {
        UUID goalId = UUID.randomUUID();
        FitnessGoal paused = new FitnessGoal(
                goalId, userId, "STRENGTH_IMPROVEMENT", "Power", null,
                null, null, (short) 4, LocalDate.of(2027, 5, 1),
                null, null, null, null, null, NOW);
        paused.deactivate("PAUSED", NOW);
        when(goalRepository.findByIdAndUserId(goalId, userId)).thenReturn(Optional.of(paused));
        when(goalRepository.save(any(FitnessGoal.class))).thenAnswer(inv -> inv.getArgument(0));

        UpdateGoalRequest req = new UpdateGoalRequest(
                null, null, null, null, null, null, null,
                null, null, null, null, null, "ACTIVE", true);

        GoalResponse res = goalService.updateGoal(goalId, req);

        verify(goalRepository).deactivateActiveForUser(userId, "PAUSED", NOW);
        assertThat(res.status()).isEqualTo("ACTIVE");
        assertThat(res.isActive()).isTrue();
    }
}
