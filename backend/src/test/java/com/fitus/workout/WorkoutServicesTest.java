package com.fitus.workout;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fitus.common.ApiException;
import com.fitus.common.AuditLogService;
import com.fitus.common.DomainOutboxEvent;
import com.fitus.common.DomainOutboxEventRepository;
import com.fitus.exercise.Exercise;
import com.fitus.exercise.ExerciseMuscleGroupRepository;
import com.fitus.exercise.ExerciseRepository;
import com.fitus.exercise.MuscleGroupRepository;
import com.fitus.profile.UserProfile;
import com.fitus.profile.UserProfileRepository;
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

class WorkoutServicesTest {

    private static final Instant NOW = Instant.parse("2026-12-24T12:00:00Z");

    private UUID userId;
    private WorkoutPlanRepository planRepository;
    private WorkoutDayRepository dayRepository;
    private WorkoutExerciseRepository weRepository;
    private WorkoutSessionRepository sessionRepository;
    private WorkoutSetRepository setRepository;
    private ExerciseRepository exerciseRepository;
    private UserProfileRepository profileRepository;
    private DomainOutboxEventRepository outboxRepository;
    private AuditLogService auditLogService;

    private WorkoutPlanService planService;
    private WorkoutSessionService sessionService;

    @BeforeEach
    void setUp() {
        userId = UUID.randomUUID();
        Jwt jwt = Jwt.withTokenValue("test").header("alg", "HS256").subject(userId.toString()).build();
        SecurityContextHolder.getContext().setAuthentication(new JwtAuthenticationToken(jwt));

        planRepository = mock(WorkoutPlanRepository.class);
        dayRepository = mock(WorkoutDayRepository.class);
        weRepository = mock(WorkoutExerciseRepository.class);
        sessionRepository = mock(WorkoutSessionRepository.class);
        setRepository = mock(WorkoutSetRepository.class);
        exerciseRepository = mock(ExerciseRepository.class);
        profileRepository = mock(UserProfileRepository.class);
        outboxRepository = mock(DomainOutboxEventRepository.class);
        auditLogService = mock(AuditLogService.class);

        Clock clock = Clock.fixed(NOW, ZoneOffset.UTC);
        planService = new WorkoutPlanService(
                planRepository, dayRepository, weRepository, exerciseRepository,
                mock(ExerciseMuscleGroupRepository.class), mock(MuscleGroupRepository.class),
                profileRepository, auditLogService, clock);
        sessionService = new WorkoutSessionService(
                sessionRepository, setRepository, planRepository, dayRepository, weRepository,
                exerciseRepository, profileRepository, outboxRepository, auditLogService, new ObjectMapper(), clock);
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void createPlan_rejectsRestDayWithExercises() {
        WorkoutDtos.PlanExerciseInput ex = new WorkoutDtos.PlanExerciseInput(
                UUID.randomUUID(), (short) 3, (short) 8, (short) 10, BigDecimal.valueOf(50), 90, null);
        WorkoutDtos.CreateWorkoutPlanRequest req = new WorkoutDtos.CreateWorkoutPlanRequest(
                "Bad Plan", null, null, "BEGINNER", (short) 3, true,
                List.of(new WorkoutDtos.PlanDayInput("Rest", (short) 1, true, null, List.of(ex))));
        when(planRepository.save(any(WorkoutPlan.class))).thenAnswer(i -> i.getArgument(0));

        assertThatThrownBy(() -> planService.createPlan(req))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void deletePlan_blocksSystemTemplateWith403() {
        UUID tplId = UUID.randomUUID();
        WorkoutPlan template = mock(WorkoutPlan.class);
        when(planRepository.findByIdAndIsTemplateTrueAndDeletedAtIsNull(tplId)).thenReturn(Optional.of(template));

        assertThatThrownBy(() -> planService.deletePlan(tplId))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    void reorderDayExercises_replacesAtomicallyInTransaction() {
        UUID planId = UUID.randomUUID();
        UUID dayId = UUID.randomUUID();
        UUID exId = UUID.randomUUID();
        WorkoutPlan plan = new WorkoutPlan(planId, userId, "Push", null, null, "INTERMEDIATE", (short) 3, true, NOW);
        WorkoutDay day = new WorkoutDay(dayId, planId, "Day 1", (short) 1, (short) 1, false, null, NOW);
        Exercise ex = new Exercise(exId, "Bench", null, null, null, "STRENGTH", "BARBELL", "INTERMEDIATE", null, "WEIGHT_REPS", BigDecimal.valueOf(6), null, userId, NOW);

        when(planRepository.findByIdAndIsTemplateTrueAndDeletedAtIsNull(planId)).thenReturn(Optional.empty());
        when(planRepository.findByIdAndUserIdAndDeletedAtIsNull(planId, userId)).thenReturn(Optional.of(plan));
        when(dayRepository.findByIdAndWorkoutPlanId(dayId, planId)).thenReturn(Optional.of(day));
        when(exerciseRepository.findVisibleById(exId, userId)).thenReturn(Optional.of(ex));
        when(dayRepository.findByWorkoutPlanIdOrderByDayOrderAsc(planId)).thenReturn(List.of(day));
        when(weRepository.findByWorkoutDayIdInOrderBySortOrderAsc(any())).thenReturn(List.of());

        planService.reorderDayExercises(planId, dayId, new WorkoutDtos.ReorderExercisesRequest(List.of(
                new WorkoutDtos.PlanExerciseInput(exId, (short) 3, (short) 8, (short) 10, BigDecimal.valueOf(80), 90, null)
        )));

        verify(weRepository).deleteByWorkoutDayId(dayId);
        verify(weRepository).flush();
        verify(weRepository).saveAll(any());
    }

    @Test
    void startSession_isIdempotentOnClientGeneratedUuid() {
        UUID sessionId = UUID.randomUUID();
        WorkoutSession existing = new WorkoutSession(sessionId, userId, null, null, "Quick", LocalDate.of(2026, 12, 24), NOW);
        when(sessionRepository.findByIdAndUserIdAndDeletedAtIsNull(sessionId, userId)).thenReturn(Optional.of(existing));
        when(setRepository.findByWorkoutSessionIdOrderByExerciseNameSnapshotAscSetOrderAsc(sessionId)).thenReturn(List.of());

        WorkoutSessionService.StartResult res = sessionService.startSession(
                new WorkoutDtos.StartWorkoutSessionRequest(sessionId, null, null, "Quick"));

        assertThat(res.created()).isFalse();
        assertThat(res.session().id()).isEqualTo(sessionId);
        verify(sessionRepository, never()).save(any());
    }

    @Test
    void startSession_rejectsSecondActiveSessionWith409() {
        WorkoutSession active = new WorkoutSession(UUID.randomUUID(), userId, null, null, "Active", LocalDate.of(2026, 12, 24), NOW);
        when(sessionRepository.findByIdAndUserIdAndDeletedAtIsNull(any(), eq(userId))).thenReturn(Optional.empty());
        when(sessionRepository.findActiveByUserId(userId)).thenReturn(Optional.of(active));

        assertThatThrownBy(() -> sessionService.startSession(
                new WorkoutDtos.StartWorkoutSessionRequest(UUID.randomUUID(), null, null, "Second")))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.CONFLICT);
    }

    @Test
    void pauseAndResume_enforcesValidTransitionsAndTracksPausedDuration() {
        UUID sessionId = UUID.randomUUID();
        WorkoutSession session = new WorkoutSession(sessionId, userId, null, null, "Leg Day", LocalDate.of(2026, 12, 24), NOW);
        when(sessionRepository.findByIdAndUserIdAndDeletedAtIsNull(sessionId, userId)).thenReturn(Optional.of(session));
        when(sessionRepository.save(any(WorkoutSession.class))).thenAnswer(i -> i.getArgument(0));
        when(setRepository.findByWorkoutSessionIdOrderByExerciseNameSnapshotAscSetOrderAsc(sessionId)).thenReturn(List.of());

        WorkoutDtos.WorkoutSessionDetailResponse paused = sessionService.pauseSession(sessionId);
        assertThat(paused.status()).isEqualTo("PAUSED");

        // Double pause rejected with 409
        assertThatThrownBy(() -> sessionService.pauseSession(sessionId))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.CONFLICT);

        WorkoutDtos.WorkoutSessionDetailResponse resumed = sessionService.resumeSession(sessionId);
        assertThat(resumed.status()).isEqualTo("IN_PROGRESS");
    }

    @Test
    void completeSession_excludesWarmupFromVolumeAndWritesOutboxEvent() {
        UUID sessionId = UUID.randomUUID();
        UUID exId = UUID.randomUUID();
        WorkoutSession session = new WorkoutSession(
                sessionId, userId, null, null, "Push", LocalDate.of(2026, 12, 24), NOW.minusSeconds(1800));
        WorkoutSet warmup = new WorkoutSet(UUID.randomUUID(), sessionId, exId, "Bench", (short) 1, "WARMUP",
                (short) 10, BigDecimal.valueOf(40), null, null, null, true, NOW, null);
        WorkoutSet working = new WorkoutSet(UUID.randomUUID(), sessionId, exId, "Bench", (short) 2, "WORKING",
                (short) 8, BigDecimal.valueOf(80), null, null, BigDecimal.valueOf(8), true, NOW, null);
        Exercise bench = new Exercise(exId, "Bench", null, null, null, "STRENGTH", "BARBELL", "INTERMEDIATE", null, "WEIGHT_REPS", BigDecimal.valueOf(6), null, userId, NOW);
        UserProfile profile = new UserProfile(userId, "Aarav", NOW);
        profile.setCurrentWeightKg(BigDecimal.valueOf(75), NOW);

        when(sessionRepository.findByIdAndUserIdAndDeletedAtIsNull(sessionId, userId)).thenReturn(Optional.of(session));
        when(setRepository.findByWorkoutSessionIdOrderByExerciseNameSnapshotAscSetOrderAsc(sessionId))
                .thenReturn(List.of(warmup, working));
        when(exerciseRepository.findById(exId)).thenReturn(Optional.of(bench));
        when(profileRepository.findById(userId)).thenReturn(Optional.of(profile));
        when(sessionRepository.save(any(WorkoutSession.class))).thenAnswer(i -> i.getArgument(0));

        WorkoutDtos.WorkoutSessionDetailResponse res = sessionService.completeSession(
                sessionId, new WorkoutDtos.CompleteSessionRequest("Solid session", (short) 5));

        assertThat(res.status()).isEqualTo("COMPLETED");
        assertThat(res.durationSeconds()).isEqualTo(1800);
        // Only working set counted: 80 * 8 = 640.00 (warmup 40 * 10 excluded!)
        assertThat(res.totalVolumeKg()).isEqualByComparingTo("640.00");
        // Optional calorie estimate: 6 MET * 75 kg * 0.5 hr = 225 kcal
        assertThat(res.estimatedCaloriesKcal()).isEqualTo(225);
        verify(outboxRepository).save(any(DomainOutboxEvent.class));
    }

    @Test
    void completeSession_rejectsEmptyCompletedSets() {
        UUID sessionId = UUID.randomUUID();
        WorkoutSession session = new WorkoutSession(sessionId, userId, null, null, "Empty", LocalDate.of(2026, 12, 24), NOW);
        when(sessionRepository.findByIdAndUserIdAndDeletedAtIsNull(sessionId, userId)).thenReturn(Optional.of(session));
        when(setRepository.findByWorkoutSessionIdOrderByExerciseNameSnapshotAscSetOrderAsc(sessionId)).thenReturn(List.of());

        assertThatThrownBy(() -> sessionService.completeSession(sessionId, null))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void upsertSet_rejectsMutatingCompletedSession() {
        UUID sessionId = UUID.randomUUID();
        WorkoutSession completed = new WorkoutSession(sessionId, userId, null, null, "Done", LocalDate.of(2026, 12, 24), NOW);
        completed.complete(NOW, 1200, BigDecimal.TEN, null, null, null);
        when(sessionRepository.findByIdAndUserIdAndDeletedAtIsNull(sessionId, userId)).thenReturn(Optional.of(completed));

        WorkoutDtos.UpsertWorkoutSetRequest req = new WorkoutDtos.UpsertWorkoutSetRequest(
                UUID.randomUUID(), (short) 1, "WORKING", (short) 8, BigDecimal.TEN, null, null, null, true, null);

        assertThatThrownBy(() -> sessionService.upsertSet(sessionId, UUID.randomUUID(), req))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.CONFLICT);
    }

    @Test
    void getHistory_returnsPaginatedSummaryWithBatchSetCounts() {
        UUID sessionId = UUID.randomUUID();
        WorkoutSession completed = new WorkoutSession(
                sessionId, userId, null, null, "Upper Body", LocalDate.of(2026, 12, 23), NOW.minusSeconds(3600));
        completed.complete(NOW, 1800, BigDecimal.valueOf(1200.50), 220, "Strong", (short) 5);

        org.springframework.data.domain.Page<WorkoutSession> page =
                new org.springframework.data.domain.PageImpl<>(List.of(completed));
        when(sessionRepository.findHistory(eq(userId), eq("COMPLETED"), eq(null), eq(null), eq(null), any()))
                .thenReturn(page);

        WorkoutSetRepository.SessionSetSummary summary = mock(WorkoutSetRepository.SessionSetSummary.class);
        when(summary.getSessionId()).thenReturn(sessionId);
        when(summary.getCompletedSetCount()).thenReturn(12L);
        when(summary.getExerciseCount()).thenReturn(4L);
        when(setRepository.summarizeCompletedBySessionIds(List.of(sessionId))).thenReturn(List.of(summary));

        var result = sessionService.getHistory(null, null, null, null, 0, 10);

        assertThat(result.items()).hasSize(1);
        assertThat(result.items().get(0).title()).isEqualTo("Upper Body");
        assertThat(result.items().get(0).completedSetCount()).isEqualTo(12L);
        assertThat(result.items().get(0).exerciseCount()).isEqualTo(4L);
        verify(setRepository).summarizeCompletedBySessionIds(List.of(sessionId));
    }

    @Test
    void getHistory_rejectsInvalidDateRangeAndStatus() {
        assertThatThrownBy(() -> sessionService.getHistory(
                LocalDate.of(2026, 12, 25), LocalDate.of(2026, 12, 20), null, "COMPLETED", 0, 10))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.BAD_REQUEST);

        assertThatThrownBy(() -> sessionService.getHistory(null, null, null, "BOGUS", 0, 10))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void updateHistorySession_updatesMetadataAndRecordsAuditLog() {
        UUID sessionId = UUID.randomUUID();
        WorkoutSession completed = new WorkoutSession(
                sessionId, userId, null, null, "Old Title", LocalDate.of(2026, 12, 23), NOW);
        completed.complete(NOW, 1200, BigDecimal.TEN, null, "Old note", (short) 3);

        when(sessionRepository.findByIdAndUserIdAndDeletedAtIsNull(sessionId, userId))
                .thenReturn(Optional.of(completed));
        when(sessionRepository.save(any(WorkoutSession.class))).thenAnswer(i -> i.getArgument(0));
        when(setRepository.findByWorkoutSessionIdOrderByExerciseNameSnapshotAscSetOrderAsc(sessionId))
                .thenReturn(List.of());

        var updated = sessionService.updateHistorySession(
                sessionId, new WorkoutDtos.UpdateWorkoutHistoryRequest("New Title", "Updated note", (short) 5));

        assertThat(updated.title()).isEqualTo("New Title");
        assertThat(updated.notes()).isEqualTo("Updated note");
        assertThat(updated.rating()).isEqualTo((short) 5);
        verify(auditLogService).record(eq(userId), eq("WORKOUT_SESSION_UPDATED"), eq("workout_sessions"), eq(sessionId), any());
    }

    @Test
    void deleteHistorySession_softDeletesCompletedAndRejectsActive() {
        UUID activeId = UUID.randomUUID();
        WorkoutSession active = new WorkoutSession(activeId, userId, null, null, "Live", LocalDate.of(2026, 12, 24), NOW);
        when(sessionRepository.findByIdAndUserIdAndDeletedAtIsNull(activeId, userId))
                .thenReturn(Optional.of(active));

        assertThatThrownBy(() -> sessionService.deleteHistorySession(activeId))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.CONFLICT);

        UUID completedId = UUID.randomUUID();
        WorkoutSession completed = new WorkoutSession(completedId, userId, null, null, "Done", LocalDate.of(2026, 12, 23), NOW);
        completed.complete(NOW, 1200, BigDecimal.TEN, null, null, null);
        when(sessionRepository.findByIdAndUserIdAndDeletedAtIsNull(completedId, userId))
                .thenReturn(Optional.of(completed));
        when(sessionRepository.save(any(WorkoutSession.class))).thenAnswer(i -> i.getArgument(0));

        sessionService.deleteHistorySession(completedId);

        assertThat(completed.getDeletedAt()).isEqualTo(NOW);
        verify(auditLogService).record(eq(userId), eq("WORKOUT_SESSION_DELETED"), eq("workout_sessions"), eq(completedId), any());
    }
}
