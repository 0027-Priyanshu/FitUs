package com.fitus.analytics;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.fitus.common.ApiException;
import com.fitus.exercise.Exercise;
import com.fitus.exercise.ExerciseMuscleGroup;
import com.fitus.exercise.ExerciseMuscleGroupRepository;
import com.fitus.exercise.ExerciseRepository;
import com.fitus.exercise.MuscleGroup;
import com.fitus.exercise.MuscleGroupRepository;
import com.fitus.goal.FitnessGoal;
import com.fitus.goal.FitnessGoalRepository;
import com.fitus.profile.UserProfile;
import com.fitus.profile.UserProfileRepository;
import com.fitus.profile.WeightHistory;
import com.fitus.profile.WeightHistoryRepository;
import com.fitus.workout.WorkoutSession;
import com.fitus.workout.WorkoutSessionRepository;
import com.fitus.workout.WorkoutSetRepository;
import com.fitus.workout.WorkoutSetRepository.EligibleCompletedSetRow;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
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

class AnalyticsServicesTest {

    private static final Instant NOW = Instant.parse("2026-12-24T12:00:00Z");
    private static final LocalDate TODAY = LocalDate.of(2026, 12, 24);
    private final Clock clock = Clock.fixed(NOW, ZoneOffset.UTC);

    private UUID userId;
    private WeightHistoryRepository weightRepo;
    private FitnessGoalRepository goalRepo;
    private UserProfileRepository profileRepo;
    private WorkoutSessionRepository sessionRepo;
    private WorkoutSetRepository setRepo;
    private ExerciseRepository exerciseRepo;
    private ExerciseMuscleGroupRepository emgRepo;
    private MuscleGroupRepository mgRepo;

    private BodyProgressService bodyService;
    private StrengthAnalyticsService strengthService;
    private WorkoutAnalyticsService workoutService;
    private InsightsService insightsService;

    @BeforeEach
    void setUp() {
        userId = UUID.randomUUID();
        Jwt jwt = Jwt.withTokenValue("test").header("alg", "HS256").subject(userId.toString()).build();
        SecurityContextHolder.getContext().setAuthentication(new JwtAuthenticationToken(jwt));

        weightRepo = mock(WeightHistoryRepository.class);
        goalRepo = mock(FitnessGoalRepository.class);
        profileRepo = mock(UserProfileRepository.class);
        sessionRepo = mock(WorkoutSessionRepository.class);
        setRepo = mock(WorkoutSetRepository.class);
        exerciseRepo = mock(ExerciseRepository.class);
        emgRepo = mock(ExerciseMuscleGroupRepository.class);
        mgRepo = mock(MuscleGroupRepository.class);

        bodyService = new BodyProgressService(weightRepo, goalRepo, profileRepo, clock);
        strengthService = new StrengthAnalyticsService(setRepo, exerciseRepo, profileRepo, clock);
        workoutService = new WorkoutAnalyticsService(sessionRepo, setRepo, emgRepo, mgRepo, profileRepo, strengthService, clock);
        insightsService = new InsightsService(sessionRepo, setRepo, workoutService, profileRepo, clock);
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    // ---- 5.1 DateRangeResolver ----

    @Test
    void dateRangeResolver_parsesNamedPeriodsAndRejectsInvalid() {
        var r7 = DateRangeResolver.resolve("7D", null, null, "UTC", clock);
        assertThat(r7.from()).isEqualTo(TODAY.minusDays(6));
        assertThat(r7.to()).isEqualTo(TODAY);

        var rAll = DateRangeResolver.resolve("ALL", null, null, "Asia/Kolkata", clock);
        assertThat(rAll.from()).isNull();
        assertThat(rAll.zoneId().getId()).isEqualTo("Asia/Kolkata");

        assertThatThrownBy(() -> DateRangeResolver.resolve("BOGUS", null, null, "UTC", clock))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.BAD_REQUEST);

        assertThatThrownBy(() -> DateRangeResolver.resolve("30D", TODAY, TODAY.minusDays(5), "UTC", clock))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }

    // ---- 5.2 BodyProgressService ----

    @Test
    void bodyProgress_deduplicatesSameDayAndComputesLossGoalProgress() {
        LocalDate d1 = TODAY.minusDays(10);
        WeightHistory older = new WeightHistory(UUID.randomUUID(), userId, BigDecimal.valueOf(80), null, d1, "MANUAL", null, NOW.minusSeconds(3600));
        WeightHistory newer = new WeightHistory(UUID.randomUUID(), userId, BigDecimal.valueOf(79), BigDecimal.valueOf(18.5), d1, "MANUAL", null, NOW);
        WeightHistory latest = new WeightHistory(UUID.randomUUID(), userId, BigDecimal.valueOf(75), null, TODAY, "MANUAL", null, NOW);

        when(profileRepo.findById(userId)).thenReturn(Optional.of(new UserProfile(userId, "User", NOW)));
        when(weightRepo.findByUserIdAndRecordedDateBetweenOrderByRecordedDateAscRecordedAtAsc(eq(userId), any(), any()))
                .thenReturn(List.of(older, newer, latest));
        when(weightRepo.findFirstByUserIdAndRecordedDateLessThanEqualOrderByRecordedDateDescRecordedAtDesc(eq(userId), any()))
                .thenReturn(Optional.empty());

        FitnessGoal lossGoal = new FitnessGoal(UUID.randomUUID(), userId, "WEIGHT_LOSS", "Cut",
                BigDecimal.valueOf(80), BigDecimal.valueOf(70), null, (short) 4, null, null, null, null, null, null, NOW);
        when(goalRepo.findByUserIdAndIsActiveTrue(userId)).thenReturn(Optional.of(lossGoal));

        var res = bodyService.getBodyProgress("30D", null, null);
        assertThat(res.series()).hasSize(2); // d1 deduplicated to newer (79)
        assertThat(res.series().get(0).weightKg()).isEqualByComparingTo("79");
        assertThat(res.hasBodyFatData()).isTrue();
        assertThat(res.periodChangeKg()).isEqualByComparingTo("-4.00");
        assertThat(res.goalProgress()).isNotNull();
        assertThat(res.goalProgress().completionPct()).isEqualByComparingTo("50.0");
    }

    @Test
    void bodyProgress_handlesEqualStartAndTargetSafely() {
        FitnessGoal maint = new FitnessGoal(UUID.randomUUID(), userId, "MAINTENANCE", "Maintain",
                BigDecimal.valueOf(75), BigDecimal.valueOf(75), null, null, null, null, null, null, null, null, NOW);
        var summary = BodyProgressService.buildGoalProgress(maint, BigDecimal.valueOf(75));
        assertThat(summary.completionPct()).isNull();
        assertThat(summary.remainingKg()).isEqualByComparingTo("0.00");
    }

    // ---- 5.3 StrengthAnalyticsService ----

    @Test
    void epley1Rm_enforcesRepBoundsAndValidWeight() {
        assertThat(StrengthAnalyticsService.calculateEpley1Rm(BigDecimal.valueOf(100), (short) 1))
                .isEqualByComparingTo("100.00");
        assertThat(StrengthAnalyticsService.calculateEpley1Rm(BigDecimal.valueOf(100), (short) 10))
                .isEqualByComparingTo("133.33");
        // >12 reps excluded from e1RM
        assertThat(StrengthAnalyticsService.calculateEpley1Rm(BigDecimal.valueOf(60), (short) 15)).isNull();
        // null/zero weight excluded
        assertThat(StrengthAnalyticsService.calculateEpley1Rm(null, (short) 8)).isNull();
        assertThat(StrengthAnalyticsService.calculateEpley1Rm(BigDecimal.ZERO, (short) 8)).isNull();
    }

    @Test
    void exerciseProgression_rejectsCrossUserExerciseWith404() {
        UUID foreignEx = UUID.randomUUID();
        when(profileRepo.findById(userId)).thenReturn(Optional.empty());
        when(exerciseRepo.findVisibleById(foreignEx, userId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> strengthService.getExerciseProgression(foreignEx, "30D", null, null))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void exerciseProgression_handlesBodyweightWithoutInventedLoad() {
        UUID exId = UUID.randomUUID();
        Exercise pullup = new Exercise(exId, "Pull-up", null, null, null, "CALISTHENICS", "BODYWEIGHT", "INTERMEDIATE", null, "BODYWEIGHT_REPS", null, null, null, NOW);
        EligibleCompletedSetRow row = mockSetRow(UUID.randomUUID(), TODAY, exId, "Pull-up", null, (short) 12);

        when(profileRepo.findById(userId)).thenReturn(Optional.empty());
        when(exerciseRepo.findVisibleById(exId, userId)).thenReturn(Optional.of(pullup));
        when(setRepo.findEligibleSetsForExercise(eq(userId), eq(exId), any(), any())).thenReturn(List.of(row));

        var res = strengthService.getExerciseProgression(exId, "30D", null, null);
        assertThat(res.isBodyweight()).isTrue();
        assertThat(res.bestWeightKg()).isNull();
        assertThat(res.bestEstimated1RmKg()).isNull();
        assertThat(res.bestReps()).isEqualTo((short) 12);
    }

    // ---- 5.4 WorkoutAnalyticsService ----

    @Test
    void dailyStreaks_computesCurrentAndLongestAccurately() {
        List<LocalDate> dates = List.of(
                TODAY.minusDays(10),
                TODAY.minusDays(9),
                TODAY.minusDays(8),
                TODAY.minusDays(7),
                TODAY.minusDays(1),
                TODAY
        );
        var streak = WorkoutAnalyticsService.computeDailyStreaks(dates, TODAY);
        assertThat(streak.current()).isEqualTo(2);
        assertThat(streak.longest()).isEqualTo(4);

        var empty = WorkoutAnalyticsService.computeDailyStreaks(List.of(), TODAY);
        assertThat(empty.current()).isZero();
        assertThat(empty.longest()).isZero();
    }

    @Test
    void muscleAnalytics_weightsPrimary1AndSecondary05() {
        UUID exId = UUID.randomUUID();
        UUID chestId = UUID.randomUUID();
        UUID triId = UUID.randomUUID();
        MuscleGroup chest = mock(MuscleGroup.class);
        when(chest.getId()).thenReturn(chestId);
        when(chest.getSlug()).thenReturn("chest");
        when(chest.getName()).thenReturn("Chest");
        when(chest.getBodyRegion()).thenReturn("UPPER");
        MuscleGroup tri = mock(MuscleGroup.class);
        when(tri.getId()).thenReturn(triId);
        when(tri.getSlug()).thenReturn("triceps");
        when(tri.getName()).thenReturn("Triceps");
        when(tri.getBodyRegion()).thenReturn("UPPER");

        ExerciseMuscleGroup p = new ExerciseMuscleGroup(exId, chestId, "PRIMARY");
        ExerciseMuscleGroup s = new ExerciseMuscleGroup(exId, triId, "SECONDARY");

        EligibleCompletedSetRow benchRow = mockSetRow(
                UUID.randomUUID(), TODAY, exId, "Bench", BigDecimal.valueOf(100), (short) 5);
        when(profileRepo.findById(userId)).thenReturn(Optional.empty());
        when(setRepo.findEligibleCompletedSetsForUser(eq(userId), any(), any()))
                .thenReturn(List.of(benchRow));
        when(mgRepo.findAll()).thenReturn(List.of(chest, tri));
        when(emgRepo.findByIdExerciseIdIn(any())).thenReturn(List.of(p, s));

        var res = workoutService.getMuscleAnalytics("30D", null, null);
        assertThat(res.totalWeightedSets()).isEqualByComparingTo("1.5");
        assertThat(res.sufficientData()).isFalse();
        assertThat(res.muscles()).hasSize(2);
        assertThat(res.muscles().get(0).name()).isEqualTo("Chest");
        assertThat(res.muscles().get(0).weightedSets()).isEqualByComparingTo("1.0");
        assertThat(res.muscles().get(1).weightedSets()).isEqualByComparingTo("0.5");
    }

    // ---- 5.5 InsightsService ----

    @Test
    void insights_handlesZeroBaselineAndDetectsPlateauOnlyWith4Sessions() {
        UUID exId = UUID.randomUUID();
        // 4 sessions with flat 100kg x 5 -> 0.0% change -> plateau indicator triggered
        List<EligibleCompletedSetRow> flatRows = List.of(
                mockSetRow(UUID.randomUUID(), TODAY.minusDays(40), exId, "Squat", BigDecimal.valueOf(100), (short) 5),
                mockSetRow(UUID.randomUUID(), TODAY.minusDays(30), exId, "Squat", BigDecimal.valueOf(100), (short) 5),
                mockSetRow(UUID.randomUUID(), TODAY.minusDays(20), exId, "Squat", BigDecimal.valueOf(100), (short) 5),
                mockSetRow(UUID.randomUUID(), TODAY.minusDays(10), exId, "Squat", BigDecimal.valueOf(100), (short) 5)
        );
        when(setRepo.findEligibleCompletedSetsForUser(eq(userId), any(), any())).thenReturn(flatRows);
        var plateaus = insightsService.detectPlateaus(userId, TODAY.minusDays(59), TODAY);
        assertThat(plateaus).hasSize(1);
        assertThat(plateaus.get(0).type()).isEqualTo("PLATEAU");

        // Zero baseline comparison produces null volumeChangePct (no divide-by-zero)
        when(profileRepo.findById(userId)).thenReturn(Optional.empty());
        when(sessionRepo.findCompletedInRange(eq(userId), any(), any())).thenReturn(List.of());
        when(mgRepo.findAll()).thenReturn(List.of());
        var ins = insightsService.getInsights();
        assertThat(ins.weeklyComparison().volumeChangePct()).isNull();
    }

    private EligibleCompletedSetRow mockSetRow(
            UUID sessionId,
            LocalDate date,
            UUID exId,
            String name,
            BigDecimal weightKg,
            Short reps
    ) {
        EligibleCompletedSetRow r = mock(EligibleCompletedSetRow.class);
        when(r.getSessionId()).thenReturn(sessionId);
        when(r.getLocalDate()).thenReturn(date);
        when(r.getExerciseId()).thenReturn(exId);
        when(r.getExerciseName()).thenReturn(name);
        when(r.getSetType()).thenReturn("WORKING");
        when(r.getWeightKg()).thenReturn(weightKg);
        when(r.getReps()).thenReturn(reps);
        when(r.getCompletedAt()).thenReturn(NOW);
        return r;
    }
}
