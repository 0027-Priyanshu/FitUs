package com.fitus.gamification;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fitus.analytics.StrengthAnalyticsService;
import com.fitus.common.AuditLogService;
import com.fitus.profile.UserProfile;
import com.fitus.profile.UserProfileRepository;
import com.fitus.user.UserXp;
import com.fitus.user.UserXpRepository;
import com.fitus.workout.WorkoutSessionRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class GamificationServicesTest {

    private static final Instant NOW = Instant.parse("2026-12-24T12:00:00Z");
    private static final LocalDate TODAY = LocalDate.of(2026, 12, 24);
    private final Clock clock = Clock.fixed(NOW, ZoneOffset.UTC);

    @Test
    void levelCurve_matchesQuadraticFormulaExactly() {
        assertThat(XpLevelService.xpRequiredForLevel(1)).isEqualTo(0L);
        assertThat(XpLevelService.xpRequiredForLevel(2)).isEqualTo(100L);
        assertThat(XpLevelService.xpRequiredForLevel(3)).isEqualTo(400L);
        assertThat(XpLevelService.xpRequiredForLevel(5)).isEqualTo(1600L);
        assertThat(XpLevelService.xpRequiredForLevel(10)).isEqualTo(8100L);

        assertThat(XpLevelService.calculateLevel(0)).isEqualTo(1);
        assertThat(XpLevelService.calculateLevel(99)).isEqualTo(1);
        assertThat(XpLevelService.calculateLevel(100)).isEqualTo(2);
        assertThat(XpLevelService.calculateLevel(399)).isEqualTo(2);
        assertThat(XpLevelService.calculateLevel(400)).isEqualTo(3);
        assertThat(XpLevelService.calculateLevel(1600)).isEqualTo(5);
        assertThat(XpLevelService.calculateLevel(8100)).isEqualTo(10);

        var prog = XpLevelService.computeProgress(250);
        assertThat(prog.currentLevel()).isEqualTo(2);
        assertThat(prog.xpInCurrentLevel()).isEqualTo(150);
        assertThat(prog.xpRequiredForNextLevel()).isEqualTo(300);
        assertThat(prog.progressPct()).isEqualByComparingTo("50.0");
    }

    @Test
    void awardXp_isIdempotentPerSourceTypeAndSourceId() {
        UUID userId = UUID.randomUUID();
        UUID sessionId = UUID.randomUUID();
        XpLedgerRepository ledgerRepo = mock(XpLedgerRepository.class);
        UserXpRepository userXpRepo = mock(UserXpRepository.class);
        XpLevelService service = new XpLevelService(ledgerRepo, userXpRepo, clock);

        UserXp xp = new UserXp(userId, NOW);
        when(userXpRepo.findById(userId)).thenReturn(Optional.of(xp));
        when(ledgerRepo.existsByUserIdAndSourceTypeAndSourceId(userId, "WORKOUT_BASE", sessionId))
                .thenReturn(false)
                .thenReturn(true);

        boolean first = service.awardXp(userId, "WORKOUT_BASE", sessionId, 50, "Base");
        boolean duplicate = service.awardXp(userId, "WORKOUT_BASE", sessionId, 50, "Base");

        assertThat(first).isTrue();
        assertThat(duplicate).isFalse();
        assertThat(xp.getTotalXp()).isEqualTo(50L);

        // Distinct source_type for the same workout session is allowed
        when(ledgerRepo.existsByUserIdAndSourceTypeAndSourceId(userId, "WORKOUT_PLANNED_BONUS", sessionId))
                .thenReturn(false);
        assertThat(service.awardXp(userId, "WORKOUT_PLANNED_BONUS", sessionId, 25, "Planned")).isTrue();
        assertThat(xp.getTotalXp()).isEqualTo(75L);
    }

    @Test
    void streakService_handlesSameDayConsecutiveMissedAndExpiry() {
        UUID userId = UUID.randomUUID();
        UserXpRepository xpRepo = mock(UserXpRepository.class);
        WorkoutSessionRepository sessionRepo = mock(WorkoutSessionRepository.class);
        UserProfileRepository profileRepo = mock(UserProfileRepository.class);
        StreakService streakService = new StreakService(xpRepo, sessionRepo, profileRepo, clock);

        UserXp xp = new UserXp(userId, NOW);
        UserProfile profile = new UserProfile(userId, "User", NOW);
        when(xpRepo.findById(userId)).thenReturn(Optional.of(xp));
        when(profileRepo.findById(userId)).thenReturn(Optional.of(profile));
        when(sessionRepo.findDistinctCompletedDatesByUserId(userId)).thenReturn(List.of(TODAY.minusDays(2), TODAY.minusDays(1)));

        // Day 1
        streakService.recordCompletedWorkoutDate(userId, TODAY.minusDays(2));
        assertThat(xp.getDailyStreakCurrent()).isEqualTo(1);
        // Same day again -> still 1
        streakService.recordCompletedWorkoutDate(userId, TODAY.minusDays(2));
        assertThat(xp.getDailyStreakCurrent()).isEqualTo(1);
        // Next day -> 2
        streakService.recordCompletedWorkoutDate(userId, TODAY.minusDays(1));
        assertThat(xp.getDailyStreakCurrent()).isEqualTo(2);
        assertThat(xp.getDailyStreakLongest()).isEqualTo(2);

        // Effective daily streak is alive when last date is yesterday
        assertThat(StreakService.effectiveDailyStreak(xp, TODAY)).isEqualTo(2);
        // Expired once > 1 day passes
        assertThat(StreakService.effectiveDailyStreak(xp, TODAY.plusDays(2))).isEqualTo(0);

        // Missed day resets current streak to 1 while preserving longest
        streakService.recordCompletedWorkoutDate(userId, TODAY.plusDays(2));
        assertThat(xp.getDailyStreakCurrent()).isEqualTo(1);
        assertThat(xp.getDailyStreakLongest()).isEqualTo(2);
    }

    @Test
    void achievementEvaluator_unlocksOnceAwardsXpAndNeverDuplicates() {
        UUID userId = UUID.randomUUID();
        UUID achId = UUID.randomUUID();
        Achievement ach = mock(Achievement.class);
        when(ach.getId()).thenReturn(achId);
        when(ach.getSlug()).thenReturn("first-workout");
        when(ach.getTitle()).thenReturn("First Step");
        when(ach.getMetricType()).thenReturn("COMPLETED_WORKOUTS");
        when(ach.getTargetValue()).thenReturn(1);
        when(ach.getXpReward()).thenReturn(50);

        AchievementRepository achRepo = mock(AchievementRepository.class);
        UserAchievementRepository uaRepo = mock(UserAchievementRepository.class);
        XpLevelService xpService = mock(XpLevelService.class);
        AuditLogService auditService = mock(AuditLogService.class);

        when(achRepo.findAllByOrderByCategoryAscTargetValueAsc()).thenReturn(List.of(ach));
        when(uaRepo.existsByUserIdAndAchievementId(userId, achId))
                .thenReturn(false)
                .thenReturn(true);

        AchievementEvaluatorService evaluator = new AchievementEvaluatorService(
                achRepo, uaRepo, mock(UserXpRepository.class), mock(WorkoutSessionRepository.class),
                mock(StrengthAnalyticsService.class), xpService, auditService, clock);

        var snapshot = new AchievementEvaluatorService.UserMetricSnapshot(1, 1, 0, 500, 1, 200, 1);
        assertThat(evaluator.evaluateAndUnlock(userId, snapshot)).isEqualTo(1);
        verify(xpService).awardXp(eq(userId), eq("ACHIEVEMENT_REWARD"), eq(achId), eq(50), any());
        verify(auditService).record(eq(userId), eq("ACHIEVEMENT_UNLOCKED"), eq("achievements"), eq(achId), any());

        // Second evaluation does not re-unlock or re-award
        assertThat(evaluator.evaluateAndUnlock(userId, snapshot)).isZero();
        verify(uaRepo).save(any(UserAchievement.class));
        verify(xpService, never()).awardXp(eq(userId), eq("WORKOUT_BASE"), any(), any(Integer.class), any());
    }
}
