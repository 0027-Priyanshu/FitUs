package com.fitus.workout;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fitus.common.ApiException;
import com.fitus.common.AuditLogService;
import com.fitus.common.DomainOutboxEvent;
import com.fitus.common.DomainOutboxEventRepository;
import com.fitus.common.PageResponse;
import com.fitus.exercise.Exercise;
import com.fitus.exercise.ExerciseRepository;
import com.fitus.profile.UserProfile;
import com.fitus.profile.UserProfileRepository;
import com.fitus.security.CurrentUser;
import com.fitus.workout.WorkoutDtos.CompleteSessionRequest;
import com.fitus.workout.WorkoutDtos.StartWorkoutSessionRequest;
import com.fitus.workout.WorkoutDtos.UpdateWorkoutHistoryRequest;
import com.fitus.workout.WorkoutDtos.UpsertWorkoutSetRequest;
import com.fitus.workout.WorkoutDtos.WorkoutHistorySummaryResponse;
import com.fitus.workout.WorkoutDtos.WorkoutSessionDetailResponse;
import com.fitus.workout.WorkoutDtos.WorkoutSetResponse;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.DateTimeException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class WorkoutSessionService {

    private static final Set<String> VALID_HISTORY_STATUSES = Set.of("COMPLETED", "ABANDONED", "IN_PROGRESS", "PAUSED");

    private final WorkoutSessionRepository sessionRepository;
    private final WorkoutSetRepository setRepository;
    private final WorkoutPlanRepository planRepository;
    private final WorkoutDayRepository dayRepository;
    private final WorkoutExerciseRepository workoutExerciseRepository;
    private final ExerciseRepository exerciseRepository;
    private final UserProfileRepository profileRepository;
    private final DomainOutboxEventRepository outboxRepository;
    private final AuditLogService auditLogService;
    private final ObjectMapper objectMapper;
    private final Clock clock;

    public WorkoutSessionService(
            WorkoutSessionRepository sessionRepository,
            WorkoutSetRepository setRepository,
            WorkoutPlanRepository planRepository,
            WorkoutDayRepository dayRepository,
            WorkoutExerciseRepository workoutExerciseRepository,
            ExerciseRepository exerciseRepository,
            UserProfileRepository profileRepository,
            DomainOutboxEventRepository outboxRepository,
            AuditLogService auditLogService,
            ObjectMapper objectMapper,
            Clock clock
    ) {
        this.sessionRepository = sessionRepository;
        this.setRepository = setRepository;
        this.planRepository = planRepository;
        this.dayRepository = dayRepository;
        this.workoutExerciseRepository = workoutExerciseRepository;
        this.exerciseRepository = exerciseRepository;
        this.profileRepository = profileRepository;
        this.outboxRepository = outboxRepository;
        this.auditLogService = auditLogService;
        this.objectMapper = objectMapper;
        this.clock = clock;
    }

    @Transactional
    public StartResult startSession(StartWorkoutSessionRequest request) {
        UUID userId = CurrentUser.requireUserId();
        UUID sessionId = request.id() != null ? request.id() : UUID.randomUUID();

        // Idempotent retry on client-generated UUID
        Optional<WorkoutSession> existingById = sessionRepository.findByIdAndUserIdAndDeletedAtIsNull(sessionId, userId);
        if (existingById.isPresent()) {
            return new StartResult(toDetail(existingById.get()), false);
        }

        // Prevent multiple active/paused sessions for the same user
        if (sessionRepository.findActiveByUserId(userId).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "Active Session Exists",
                    "You already have an active or paused workout session.", "active-session-exists");
        }

        String title = trimToNull(request.title());
        UUID planId = request.workoutPlanId();
        UUID dayId = request.workoutDayId();
        WorkoutDay day = null;

        if (planId != null) {
            WorkoutPlan plan = planRepository.findByIdAndUserIdAndDeletedAtIsNull(planId, userId)
                    .or(() -> planRepository.findByIdAndIsTemplateTrueAndDeletedAtIsNull(planId))
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Plan Not Found",
                            "Workout plan could not be found.", "plan-not-found"));
            if (title == null) title = plan.getName();
            if (dayId != null) {
                day = dayRepository.findByIdAndWorkoutPlanId(dayId, plan.getId())
                        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Day Not Found",
                                "Workout day could not be found.", "day-not-found"));
                title = day.getName();
            }
        }
        if (title == null) title = "Quick Workout";

        Instant now = clock.instant();
        ZoneId zone = resolveUserZone(userId);
        LocalDate localDate = LocalDate.now(clock.withZone(zone));

        WorkoutSession session = sessionRepository.save(
                new WorkoutSession(sessionId, userId, planId, dayId, title, localDate, now));

        // Pre-populate planned sets for convenience when starting from a workout day
        if (day != null && !day.isRestDay()) {
            List<WorkoutExercise> planned = workoutExerciseRepository.findByWorkoutDayIdOrderBySortOrderAsc(day.getId());
            for (WorkoutExercise pe : planned) {
                Exercise ex = exerciseRepository.findById(pe.getExerciseId()).orElse(null);
                if (ex == null) continue;
                for (short s = 1; s <= pe.getTargetSets(); s++) {
                    setRepository.save(new WorkoutSet(
                            UUID.randomUUID(),
                            session.getId(),
                            ex.getId(),
                            ex.getName(),
                            s,
                            "WORKING",
                            pe.getTargetRepsMin(),
                            pe.getTargetWeightKg(),
                            null,
                            null,
                            null,
                            false,
                            null,
                            null
                    ));
                }
            }
        }

        return new StartResult(toDetail(session), true);
    }

    @Transactional(readOnly = true)
    public Optional<WorkoutSessionDetailResponse> getActiveSession() {
        UUID userId = CurrentUser.requireUserId();
        return sessionRepository.findActiveByUserId(userId).map(this::toDetail);
    }

    @Transactional(readOnly = true)
    public WorkoutSessionDetailResponse getSession(UUID sessionId) {
        UUID userId = CurrentUser.requireUserId();
        return toDetail(findOwnedSession(sessionId, userId));
    }

    @Transactional(readOnly = true)
    public PageResponse<WorkoutHistorySummaryResponse> getHistory(
            LocalDate fromDate,
            LocalDate toDate,
            UUID workoutPlanId,
            String status,
            int page,
            int size
    ) {
        UUID userId = CurrentUser.requireUserId();
        if (fromDate != null && toDate != null && fromDate.isAfter(toDate)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid Date Range",
                    "Start date cannot be after end date.", "invalid-date-range");
        }

        String normalizedStatus = "COMPLETED";
        if (status != null && !status.isBlank()) {
            String upper = status.trim().toUpperCase(Locale.ROOT);
            if ("ALL".equals(upper)) {
                normalizedStatus = null;
            } else if (VALID_HISTORY_STATUSES.contains(upper)) {
                normalizedStatus = upper;
            } else {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid Status Filter",
                        "Unsupported workout session status filter.", "invalid-status-filter");
            }
        }

        int safePage = Math.max(0, page);
        int safeSize = Math.min(50, Math.max(1, size));

        Page<WorkoutSession> sessionPage = sessionRepository.findHistory(
                userId, normalizedStatus, workoutPlanId, fromDate, toDate, PageRequest.of(safePage, safeSize));

        List<UUID> sessionIds = sessionPage.getContent().stream().map(WorkoutSession::getId).toList();
        Map<UUID, WorkoutSetRepository.SessionSetSummary> summaryMap = new HashMap<>();
        if (!sessionIds.isEmpty()) {
            for (WorkoutSetRepository.SessionSetSummary s : setRepository.summarizeCompletedBySessionIds(sessionIds)) {
                summaryMap.put(s.getSessionId(), s);
            }
        }

        List<WorkoutHistorySummaryResponse> items = sessionPage.getContent().stream()
                .map(s -> {
                    WorkoutSetRepository.SessionSetSummary counts = summaryMap.get(s.getId());
                    return new WorkoutHistorySummaryResponse(
                            s.getId(),
                            s.getWorkoutPlanId(),
                            s.getTitle(),
                            s.getStatus(),
                            s.getStartedAt(),
                            s.getCompletedAt(),
                            s.getLocalDate(),
                            s.getDurationSeconds(),
                            s.getTotalVolumeKg(),
                            counts != null ? counts.getCompletedSetCount() : 0L,
                            counts != null ? counts.getExerciseCount() : 0L,
                            s.getEstimatedCaloriesKcal(),
                            s.getRating(),
                            s.getNotes()
                    );
                })
                .toList();

        return new PageResponse<>(
                items,
                sessionPage.getNumber(),
                sessionPage.getSize(),
                sessionPage.getTotalElements(),
                sessionPage.getTotalPages()
        );
    }

    @Transactional
    public WorkoutSessionDetailResponse updateHistorySession(UUID sessionId, UpdateWorkoutHistoryRequest request) {
        UUID userId = CurrentUser.requireUserId();
        WorkoutSession session = findOwnedSession(sessionId, userId);
        if (!"COMPLETED".equals(session.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "Session Not Completed",
                    "Only completed workout sessions can be edited from history.", "session-not-completed");
        }
        String newTitle = request.title() != null ? trimToNull(request.title()) : session.getTitle();
        if (newTitle == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid Title",
                    "Workout title cannot be blank.", "invalid-title");
        }
        String newNotes = request.notes() != null ? trimToNull(request.notes()) : session.getNotes();
        Short newRating = request.rating() != null ? request.rating() : session.getRating();

        session.updateHistoryMetadata(newTitle, newNotes, newRating, clock.instant());
        WorkoutSession saved = sessionRepository.save(session);

        auditLogService.record(userId, "WORKOUT_SESSION_UPDATED", "workout_sessions", saved.getId(),
                Map.of("title", saved.getTitle(), "hasNotes", saved.getNotes() != null, "rating", saved.getRating() != null ? saved.getRating() : 0));

        return toDetail(saved);
    }

    @Transactional
    public void deleteHistorySession(UUID sessionId) {
        UUID userId = CurrentUser.requireUserId();
        WorkoutSession session = findOwnedSession(sessionId, userId);
        if ("IN_PROGRESS".equals(session.getStatus()) || "PAUSED".equals(session.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "Session Active",
                    "Abandon active workout sessions before removing them from history.", "session-active");
        }
        session.softDelete(clock.instant());
        sessionRepository.save(session);

        auditLogService.record(userId, "WORKOUT_SESSION_DELETED", "workout_sessions", session.getId(),
                Map.of("status", session.getStatus(), "localDate", session.getLocalDate().toString()));
    }

    @Transactional
    public WorkoutSessionDetailResponse pauseSession(UUID sessionId) {
        UUID userId = CurrentUser.requireUserId();
        WorkoutSession session = findOwnedSession(sessionId, userId);
        if (!"IN_PROGRESS".equals(session.getStatus())) {
            throw invalidTransition(session.getStatus(), "PAUSED");
        }
        session.pause(clock.instant());
        return toDetail(sessionRepository.save(session));
    }

    @Transactional
    public WorkoutSessionDetailResponse resumeSession(UUID sessionId) {
        UUID userId = CurrentUser.requireUserId();
        WorkoutSession session = findOwnedSession(sessionId, userId);
        if (!"PAUSED".equals(session.getStatus())) {
            throw invalidTransition(session.getStatus(), "IN_PROGRESS");
        }
        session.resume(clock.instant());
        return toDetail(sessionRepository.save(session));
    }

    @Transactional
    public void abandonSession(UUID sessionId) {
        UUID userId = CurrentUser.requireUserId();
        WorkoutSession session = findOwnedSession(sessionId, userId);
        if (!"IN_PROGRESS".equals(session.getStatus()) && !"PAUSED".equals(session.getStatus())) {
            throw invalidTransition(session.getStatus(), "ABANDONED");
        }
        session.abandon(clock.instant());
        sessionRepository.save(session);
    }

    @Transactional
    public WorkoutSetResponse upsertSet(UUID sessionId, UUID setId, UpsertWorkoutSetRequest request) {
        UUID userId = CurrentUser.requireUserId();
        WorkoutSession session = findOwnedSession(sessionId, userId);
        if (!"IN_PROGRESS".equals(session.getStatus()) && !"PAUSED".equals(session.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "Session Immutable",
                    "Sets cannot be modified once a workout is completed or abandoned.", "session-immutable");
        }

        Exercise ex = exerciseRepository.findVisibleById(request.exerciseId(), userId)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Invalid Exercise",
                        "Referenced exercise does not exist or is not accessible.", "invalid-exercise"));

        Instant now = clock.instant();
        String setType = request.setType() != null ? request.setType() : "WORKING";
        boolean completed = Boolean.TRUE.equals(request.isCompleted());
        Instant completedAt = completed ? now : null;
        BigDecimal weight = scale(request.weightKg(), 2);
        BigDecimal distance = scale(request.distanceMeters(), 2);
        BigDecimal rpe = scale(request.rpe(), 1);
        String notes = trimToNull(request.notes());

        WorkoutSet saved = setRepository.findByIdAndWorkoutSessionId(setId, session.getId())
                .map(existing -> {
                    existing.update(request.setOrder(), setType, request.reps(), weight,
                            request.durationSeconds(), distance, rpe, completed, completedAt, notes);
                    return setRepository.save(existing);
                })
                .orElseGet(() -> setRepository.save(new WorkoutSet(
                        setId, session.getId(), ex.getId(), ex.getName(),
                        request.setOrder(), setType, request.reps(), weight,
                        request.durationSeconds(), distance, rpe, completed, completedAt, notes)));

        return toSetResponse(saved);
    }

    @Transactional
    public void deleteSet(UUID sessionId, UUID setId) {
        UUID userId = CurrentUser.requireUserId();
        WorkoutSession session = findOwnedSession(sessionId, userId);
        if (!"IN_PROGRESS".equals(session.getStatus()) && !"PAUSED".equals(session.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "Session Immutable",
                    "Sets cannot be deleted once a workout is completed or abandoned.", "session-immutable");
        }
        WorkoutSet set = setRepository.findByIdAndWorkoutSessionId(setId, session.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Set Not Found",
                        "Workout set could not be found.", "set-not-found"));
        setRepository.delete(set);
    }

    @Transactional
    public WorkoutSessionDetailResponse completeSession(UUID sessionId, CompleteSessionRequest request) {
        UUID userId = CurrentUser.requireUserId();
        WorkoutSession session = findOwnedSession(sessionId, userId);

        // Idempotent retry on already completed session
        if ("COMPLETED".equals(session.getStatus())) {
            return toDetail(session);
        }
        if ("ABANDONED".equals(session.getStatus())) {
            throw invalidTransition(session.getStatus(), "COMPLETED");
        }

        List<WorkoutSet> sets = setRepository.findByWorkoutSessionIdOrderByExerciseNameSnapshotAscSetOrderAsc(session.getId());
        List<WorkoutSet> completedSets = sets.stream().filter(WorkoutSet::isCompleted).toList();
        if (completedSets.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "No Completed Sets",
                    "Complete at least one set before finishing the workout.", "no-completed-sets");
        }

        Instant now = clock.instant();
        if ("PAUSED".equals(session.getStatus()) && session.getPausedAt() != null && now.isAfter(session.getPausedAt())) {
            session.resume(now);
        }

        long elapsedSec = Math.max(0, now.getEpochSecond() - session.getStartedAt().getEpochSecond());
        int activeDuration = (int) Math.max(0, elapsedSec - session.getTotalPausedSeconds());

        BigDecimal totalVolume = BigDecimal.ZERO;
        for (WorkoutSet s : completedSets) {
            if ("WARMUP".equals(s.getSetType())) continue;
            if (s.getWeightKg() != null && s.getReps() != null && s.getReps() > 0) {
                totalVolume = totalVolume.add(s.getWeightKg().multiply(BigDecimal.valueOf(s.getReps())));
            }
        }
        totalVolume = totalVolume.setScale(2, RoundingMode.HALF_UP);

        // Optional MET-based calorie estimate (never blocks completion)
        Integer estimatedCalories = estimateCalories(userId, completedSets, activeDuration);

        session.complete(
                now,
                activeDuration,
                totalVolume,
                estimatedCalories,
                request != null ? trimToNull(request.notes()) : null,
                request != null ? request.rating() : null
        );
        WorkoutSession saved = sessionRepository.save(session);

        // Write WORKOUT_COMPLETED domain event atomically to existing outbox table (no worker in Phase 4)
        Map<String, Object> payload = new HashMap<>();
        payload.put("sessionId", saved.getId().toString());
        payload.put("userId", userId.toString());
        payload.put("localDate", saved.getLocalDate().toString());
        payload.put("durationSeconds", saved.getDurationSeconds());
        payload.put("totalVolumeKg", saved.getTotalVolumeKg());
        payload.put("completedSets", completedSets.size());
        if (estimatedCalories != null) {
            payload.put("estimatedCaloriesKcal", estimatedCalories);
        }
        outboxRepository.save(new DomainOutboxEvent(
                UUID.randomUUID(),
                "WORKOUT_COMPLETED",
                "workout_sessions",
                saved.getId(),
                toJson(payload),
                now
        ));

        return toDetail(saved);
    }

    private Integer estimateCalories(UUID userId, List<WorkoutSet> completedSets, int activeDurationSeconds) {
        if (activeDurationSeconds <= 0) return null;
        UserProfile profile = profileRepository.findById(userId).orElse(null);
        if (profile == null || profile.getCurrentWeightKg() == null) return null;

        double sumMet = 0.0;
        int count = 0;
        for (UUID exId : completedSets.stream().map(WorkoutSet::getExerciseId).filter(id -> id != null).distinct().toList()) {
            Exercise ex = exerciseRepository.findById(exId).orElse(null);
            if (ex != null && ex.getMetValue() != null) {
                sumMet += ex.getMetValue().doubleValue();
                count++;
            }
        }
        if (count == 0) return null;
        double avgMet = sumMet / count;
        double hours = activeDurationSeconds / 3600.0;
        return (int) Math.round(avgMet * profile.getCurrentWeightKg().doubleValue() * hours);
    }

    private WorkoutSession findOwnedSession(UUID sessionId, UUID userId) {
        return sessionRepository.findByIdAndUserIdAndDeletedAtIsNull(sessionId, userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Session Not Found",
                        "Workout session could not be found.", "session-not-found"));
    }

    private WorkoutSessionDetailResponse toDetail(WorkoutSession s) {
        List<WorkoutSetResponse> sets = setRepository
                .findByWorkoutSessionIdOrderByExerciseNameSnapshotAscSetOrderAsc(s.getId())
                .stream()
                .map(this::toSetResponse)
                .toList();
        return new WorkoutSessionDetailResponse(
                s.getId(), s.getWorkoutPlanId(), s.getWorkoutDayId(), s.getTitle(), s.getStatus(),
                s.getStartedAt(), s.getPausedAt(), s.getTotalPausedSeconds(), s.getCompletedAt(),
                s.getLocalDate(), s.getDurationSeconds(), s.getTotalVolumeKg(),
                s.getEstimatedCaloriesKcal(), s.getNotes(), s.getRating(), s.getVersion(), sets
        );
    }

    private WorkoutSetResponse toSetResponse(WorkoutSet s) {
        return new WorkoutSetResponse(
                s.getId(), s.getExerciseId(), s.getExerciseNameSnapshot(), s.getSetOrder(),
                s.getSetType(), s.getReps(), s.getWeightKg(), s.getDurationSeconds(),
                s.getDistanceMeters(), s.getRpe(), s.isCompleted(), s.getCompletedAt(), s.getNotes()
        );
    }

    private ZoneId resolveUserZone(UUID userId) {
        return profileRepository.findById(userId)
                .map(p -> {
                    try {
                        return ZoneId.of(p.getTimezone());
                    } catch (DateTimeException ex) {
                        return ZoneId.of("UTC");
                    }
                })
                .orElse(ZoneId.of("UTC"));
    }

    private ApiException invalidTransition(String from, String to) {
        return new ApiException(HttpStatus.CONFLICT, "Invalid Session Transition",
                "Cannot transition session from " + from + " to " + to + ".", "invalid-session-transition");
    }

    private String toJson(Map<String, Object> payload) {
        try {
            return objectMapper.writeValueAsString(payload);
        } catch (JsonProcessingException ex) {
            return "{}";
        }
    }

    private BigDecimal scale(BigDecimal val, int scale) {
        return val == null ? null : val.setScale(scale, RoundingMode.HALF_UP);
    }

    private String trimToNull(String val) {
        if (val == null) return null;
        String t = val.trim();
        return t.isEmpty() ? null : t;
    }

    public record StartResult(WorkoutSessionDetailResponse session, boolean created) {}
}
