package com.fitus.workout;

import com.fitus.common.ApiException;
import com.fitus.common.AuditLogService;
import com.fitus.exercise.Exercise;
import com.fitus.exercise.ExerciseMuscleGroup;
import com.fitus.exercise.ExerciseMuscleGroupRepository;
import com.fitus.exercise.ExerciseRepository;
import com.fitus.exercise.MuscleGroup;
import com.fitus.exercise.MuscleGroupRepository;
import com.fitus.profile.UserProfileRepository;
import com.fitus.security.CurrentUser;
import com.fitus.workout.WorkoutDtos.CreateWorkoutPlanRequest;
import com.fitus.workout.WorkoutDtos.PlanDayInput;
import com.fitus.workout.WorkoutDtos.PlanExerciseInput;
import com.fitus.workout.WorkoutDtos.ReorderExercisesRequest;
import com.fitus.workout.WorkoutDtos.ScheduleDaySlot;
import com.fitus.workout.WorkoutDtos.UpdateDayScheduleRequest;
import com.fitus.workout.WorkoutDtos.UpdateWorkoutPlanRequest;
import com.fitus.workout.WorkoutDtos.WeeklyScheduleResponse;
import com.fitus.workout.WorkoutDtos.WorkoutDayResponse;
import com.fitus.workout.WorkoutDtos.WorkoutExerciseResponse;
import com.fitus.workout.WorkoutDtos.WorkoutPlanDetailResponse;
import com.fitus.workout.WorkoutDtos.WorkoutPlanSummaryResponse;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.DateTimeException;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.TextStyle;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class WorkoutPlanService {

    private final WorkoutPlanRepository planRepository;
    private final WorkoutDayRepository dayRepository;
    private final WorkoutExerciseRepository workoutExerciseRepository;
    private final ExerciseRepository exerciseRepository;
    private final ExerciseMuscleGroupRepository emgRepository;
    private final MuscleGroupRepository muscleGroupRepository;
    private final UserProfileRepository profileRepository;
    private final AuditLogService auditLogService;
    private final Clock clock;

    public WorkoutPlanService(
            WorkoutPlanRepository planRepository,
            WorkoutDayRepository dayRepository,
            WorkoutExerciseRepository workoutExerciseRepository,
            ExerciseRepository exerciseRepository,
            ExerciseMuscleGroupRepository emgRepository,
            MuscleGroupRepository muscleGroupRepository,
            UserProfileRepository profileRepository,
            AuditLogService auditLogService,
            Clock clock
    ) {
        this.planRepository = planRepository;
        this.dayRepository = dayRepository;
        this.workoutExerciseRepository = workoutExerciseRepository;
        this.exerciseRepository = exerciseRepository;
        this.emgRepository = emgRepository;
        this.muscleGroupRepository = muscleGroupRepository;
        this.profileRepository = profileRepository;
        this.auditLogService = auditLogService;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<WorkoutPlanSummaryResponse> listPlans(boolean includeTemplates) {
        UUID userId = CurrentUser.requireUserId();
        List<WorkoutPlan> plans = new ArrayList<>(planRepository.findByUserIdAndDeletedAtIsNullOrderByCreatedAtDesc(userId));
        if (includeTemplates) {
            plans.addAll(planRepository.findByIsTemplateTrueAndDeletedAtIsNullOrderByNameAsc());
        }
        if (plans.isEmpty()) {
            return List.of();
        }

        List<UUID> planIds = plans.stream().map(WorkoutPlan::getId).toList();
        List<WorkoutDay> allDays = dayRepository.findByWorkoutPlanIdInOrderByDayOrderAsc(planIds);
        List<UUID> dayIds = allDays.stream().map(WorkoutDay::getId).toList();
        List<WorkoutExercise> allWe = dayIds.isEmpty() ? List.of() : workoutExerciseRepository.findByWorkoutDayIdInOrderBySortOrderAsc(dayIds);

        Map<UUID, List<UUID>> daysByPlan = new HashMap<>();
        for (WorkoutDay d : allDays) {
            daysByPlan.computeIfAbsent(d.getWorkoutPlanId(), k -> new ArrayList<>()).add(d.getId());
        }
        Map<UUID, Integer> exCountByDay = new HashMap<>();
        for (WorkoutExercise we : allWe) {
            exCountByDay.merge(we.getWorkoutDayId(), 1, Integer::sum);
        }

        return plans.stream().map(p -> {
            List<UUID> pDays = daysByPlan.getOrDefault(p.getId(), List.of());
            int exCount = pDays.stream().mapToInt(d -> exCountByDay.getOrDefault(d, 0)).sum();
            return new WorkoutPlanSummaryResponse(
                    p.getId(), p.getName(), p.getDescription(), p.getGoalFocus(),
                    p.getDifficulty(), p.getDaysPerWeek(), p.isTemplate(), p.isActive(),
                    pDays.size(), exCount, p.getCreatedAt(), p.getUpdatedAt());
        }).toList();
    }

    @Transactional(readOnly = true)
    public WorkoutPlanDetailResponse getPlanDetail(UUID planId) {
        UUID userId = CurrentUser.requireUserId();
        WorkoutPlan plan = planRepository.findByIdAndUserIdAndDeletedAtIsNull(planId, userId)
                .or(() -> planRepository.findByIdAndIsTemplateTrueAndDeletedAtIsNull(planId))
                .orElseThrow(this::planNotFound);
        return buildPlanDetail(plan);
    }

    @Transactional
    public WorkoutPlanDetailResponse createPlan(CreateWorkoutPlanRequest request) {
        UUID userId = CurrentUser.requireUserId();
        Instant now = clock.instant();
        boolean makeActive = Boolean.TRUE.equals(request.isActive());

        if (makeActive) {
            planRepository.deactivateActiveForUser(userId, now);
        }

        short daysPerWeek = request.daysPerWeek() != null
                ? request.daysPerWeek()
                : (short) Math.max(1, Math.min(7, request.days() != null ? request.days().size() : 3));

        WorkoutPlan plan = new WorkoutPlan(
                UUID.randomUUID(),
                userId,
                request.name().trim(),
                trimToNull(request.description()),
                trimToNull(request.goalFocus()),
                request.difficulty() != null ? request.difficulty() : "INTERMEDIATE",
                daysPerWeek,
                makeActive,
                now
        );
        WorkoutPlan savedPlan = planRepository.save(plan);

        if (request.days() != null && !request.days().isEmpty()) {
            Set<Short> usedWeekdays = new HashSet<>();
            short dayOrder = 1;
            for (PlanDayInput dayInput : request.days()) {
                boolean rest = Boolean.TRUE.equals(dayInput.isRestDay());
                if (dayInput.scheduledWeekday() != null && !usedWeekdays.add(dayInput.scheduledWeekday())) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Duplicate Weekday",
                            "Only one day per weekday is allowed in a workout plan.", "duplicate-weekday");
                }
                if (rest && dayInput.exercises() != null && !dayInput.exercises().isEmpty()) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Rest Day Restriction",
                            "Rest days cannot contain exercises.", "rest-day-has-exercises");
                }
                WorkoutDay day = dayRepository.save(new WorkoutDay(
                        UUID.randomUUID(), savedPlan.getId(), dayInput.name().trim(),
                        dayOrder++, dayInput.scheduledWeekday(), rest, trimToNull(dayInput.notes()), now));

                if (!rest && dayInput.exercises() != null && !dayInput.exercises().isEmpty()) {
                    saveDayExercises(day.getId(), dayInput.exercises(), userId);
                }
            }
        }

        auditLogService.record(userId, "WORKOUT_PLAN_CREATED", "workout_plans", savedPlan.getId(), Map.of("name", savedPlan.getName()));
        return buildPlanDetail(savedPlan);
    }

    @Transactional
    public WorkoutPlanDetailResponse updatePlan(UUID planId, UpdateWorkoutPlanRequest request) {
        UUID userId = CurrentUser.requireUserId();
        WorkoutPlan plan = requireOwnedMutablePlan(planId, userId);
        Instant now = clock.instant();

        if (Boolean.TRUE.equals(request.isActive()) && !plan.isActive()) {
            planRepository.deactivateActiveForUser(userId, now);
        }

        plan.update(
                trimToNull(request.name()),
                trimToNull(request.description()),
                trimToNull(request.goalFocus()),
                request.difficulty(),
                request.daysPerWeek(),
                request.isActive(),
                now
        );
        WorkoutPlan saved = planRepository.save(plan);
        auditLogService.record(userId, "WORKOUT_PLAN_UPDATED", "workout_plans", saved.getId(), Map.of("name", saved.getName()));
        return buildPlanDetail(saved);
    }

    @Transactional
    public void deletePlan(UUID planId) {
        UUID userId = CurrentUser.requireUserId();
        WorkoutPlan plan = requireOwnedMutablePlan(planId, userId);
        plan.archive(clock.instant());
        planRepository.save(plan);
        auditLogService.record(userId, "WORKOUT_PLAN_DELETED", "workout_plans", plan.getId(), Map.of("name", plan.getName()));
    }

    @Transactional
    public WorkoutPlanDetailResponse cloneTemplate(UUID templateId) {
        UUID userId = CurrentUser.requireUserId();
        WorkoutPlan source = planRepository.findByIdAndIsTemplateTrueAndDeletedAtIsNull(templateId)
                .or(() -> planRepository.findByIdAndUserIdAndDeletedAtIsNull(templateId, userId))
                .orElseThrow(this::planNotFound);

        Instant now = clock.instant();
        WorkoutPlan copy = planRepository.save(new WorkoutPlan(
                UUID.randomUUID(), userId, source.getName() + " (Copy)", source.getDescription(),
                source.getGoalFocus(), source.getDifficulty(), source.getDaysPerWeek(), false, now));

        List<WorkoutDay> sourceDays = dayRepository.findByWorkoutPlanIdOrderByDayOrderAsc(source.getId());
        for (WorkoutDay sd : sourceDays) {
            WorkoutDay cd = dayRepository.save(new WorkoutDay(
                    UUID.randomUUID(), copy.getId(), sd.getName(), sd.getDayOrder(),
                    sd.getScheduledWeekday(), sd.isRestDay(), sd.getNotes(), now));
            List<WorkoutExercise> sourceExercises = workoutExerciseRepository.findByWorkoutDayIdOrderBySortOrderAsc(sd.getId());
            List<WorkoutExercise> clonedExercises = sourceExercises.stream()
                    .map(se -> new WorkoutExercise(
                            UUID.randomUUID(), cd.getId(), se.getExerciseId(), se.getSortOrder(),
                            se.getTargetSets(), se.getTargetRepsMin(), se.getTargetRepsMax(),
                            se.getTargetWeightKg(), se.getRestSeconds(), se.getNotes()))
                    .toList();
            if (!clonedExercises.isEmpty()) {
                workoutExerciseRepository.saveAll(clonedExercises);
            }
        }
        auditLogService.record(userId, "WORKOUT_PLAN_CLONED", "workout_plans", copy.getId(), Map.of("sourceId", source.getId().toString()));
        return buildPlanDetail(copy);
    }

    @Transactional
    public WorkoutPlanDetailResponse reorderDayExercises(UUID planId, UUID dayId, ReorderExercisesRequest request) {
        UUID userId = CurrentUser.requireUserId();
        WorkoutPlan plan = requireOwnedMutablePlan(planId, userId);
        WorkoutDay day = dayRepository.findByIdAndWorkoutPlanId(dayId, plan.getId())
                .orElseThrow(this::dayNotFound);

        if (day.isRestDay() && !request.exercises().isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Rest Day Restriction",
                    "Cannot assign exercises to a rest day.", "rest-day-has-exercises");
        }

        // Atomic replacement inside transaction avoids unique (workout_day_id, sort_order) collisions
        workoutExerciseRepository.deleteByWorkoutDayId(day.getId());
        workoutExerciseRepository.flush();
        if (!request.exercises().isEmpty()) {
            saveDayExercises(day.getId(), request.exercises(), userId);
        }
        return buildPlanDetail(plan);
    }

    // ---- Weekly Scheduling (4.4) ----

    @Transactional(readOnly = true)
    public WeeklyScheduleResponse getWeeklySchedule(LocalDate requestedWeekStart) {
        UUID userId = CurrentUser.requireUserId();
        ZoneId zone = resolveUserZone(userId);
        LocalDate today = LocalDate.now(clock.withZone(zone));
        LocalDate weekStart = (requestedWeekStart != null ? requestedWeekStart : today)
                .with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));

        WorkoutPlan activePlan = planRepository.findByUserIdAndIsActiveTrueAndDeletedAtIsNull(userId).orElse(null);
        Map<Integer, WorkoutDay> byWeekday = new HashMap<>();
        Map<UUID, Integer> exCountByDay = new HashMap<>();

        if (activePlan != null) {
            List<WorkoutDay> days = dayRepository.findByWorkoutPlanIdOrderByDayOrderAsc(activePlan.getId());
            List<UUID> dayIds = days.stream().map(WorkoutDay::getId).toList();
            if (!dayIds.isEmpty()) {
                for (WorkoutExercise we : workoutExerciseRepository.findByWorkoutDayIdInOrderBySortOrderAsc(dayIds)) {
                    exCountByDay.merge(we.getWorkoutDayId(), 1, Integer::sum);
                }
            }
            for (WorkoutDay d : days) {
                if (d.getScheduledWeekday() != null) {
                    byWeekday.put((int) d.getScheduledWeekday(), d);
                }
            }
        }

        List<ScheduleDaySlot> slots = new ArrayList<>();
        ScheduleDaySlot todaySlot = null;
        for (int i = 0; i < 7; i++) {
            int wd = i + 1;
            LocalDate date = weekStart.plusDays(i);
            boolean isToday = date.equals(today);
            WorkoutDay scheduled = byWeekday.get(wd);
            String status = scheduled == null ? "UNSCHEDULED" : (scheduled.isRestDay() ? "REST" : "WORKOUT");
            String dayLabel = DayOfWeek.of(wd).getDisplayName(TextStyle.SHORT, Locale.ENGLISH);
            ScheduleDaySlot slot = new ScheduleDaySlot(
                    wd,
                    dayLabel,
                    date,
                    isToday,
                    status,
                    scheduled != null ? scheduled.getId() : null,
                    scheduled != null ? scheduled.getName() : null,
                    scheduled != null ? exCountByDay.getOrDefault(scheduled.getId(), 0) : 0
            );
            slots.add(slot);
            if (isToday) todaySlot = slot;
        }

        return new WeeklyScheduleResponse(
                weekStart,
                today,
                activePlan != null ? activePlan.getId() : null,
                activePlan != null ? activePlan.getName() : null,
                slots,
                todaySlot
        );
    }

    @Transactional
    public WorkoutDayResponse updateDaySchedule(UUID planId, UUID dayId, UpdateDayScheduleRequest request) {
        UUID userId = CurrentUser.requireUserId();
        WorkoutPlan plan = requireOwnedMutablePlan(planId, userId);
        WorkoutDay day = dayRepository.findByIdAndWorkoutPlanId(dayId, plan.getId())
                .orElseThrow(this::dayNotFound);

        Instant now = clock.instant();
        if (request.scheduledWeekday() != null) {
            dayRepository.findByWorkoutPlanIdAndScheduledWeekday(plan.getId(), request.scheduledWeekday())
                    .ifPresent(other -> {
                        if (!other.getId().equals(day.getId())) {
                            other.setScheduledWeekday(null, now);
                            dayRepository.saveAndFlush(other);
                        }
                    });
        }

        boolean nextRest = request.isRestDay() != null ? request.isRestDay() : day.isRestDay();
        if (nextRest && !workoutExerciseRepository.findByWorkoutDayIdOrderBySortOrderAsc(day.getId()).isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Rest Day Restriction",
                    "Remove exercises from this day before marking it as a rest day.", "rest-day-has-exercises");
        }

        day.updateSchedule(request.scheduledWeekday(), request.isRestDay(), trimToNull(request.notes()), now);
        WorkoutDay saved = dayRepository.save(day);
        return buildPlanDetail(plan).days().stream()
                .filter(d -> d.id().equals(saved.getId()))
                .findFirst()
                .orElseThrow(this::dayNotFound);
    }

    private void saveDayExercises(UUID dayId, List<PlanExerciseInput> inputs, UUID userId) {
        List<WorkoutExercise> list = new ArrayList<>();
        short order = 1;
        for (PlanExerciseInput in : inputs) {
            if (in.targetRepsMax() < in.targetRepsMin()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid Rep Range",
                        "Maximum reps must be greater than or equal to minimum reps.", "invalid-rep-range");
            }
            exerciseRepository.findVisibleById(in.exerciseId(), userId)
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Invalid Exercise",
                            "Referenced exercise does not exist or is not accessible.", "invalid-exercise"));
            BigDecimal weight = in.targetWeightKg() != null
                    ? in.targetWeightKg().setScale(2, RoundingMode.HALF_UP) : null;
            list.add(new WorkoutExercise(
                    UUID.randomUUID(), dayId, in.exerciseId(), order++,
                    in.targetSets(), in.targetRepsMin(), in.targetRepsMax(),
                    weight, in.restSeconds(), trimToNull(in.notes())));
        }
        workoutExerciseRepository.saveAll(list);
    }

    private WorkoutPlanDetailResponse buildPlanDetail(WorkoutPlan plan) {
        List<WorkoutDay> days = dayRepository.findByWorkoutPlanIdOrderByDayOrderAsc(plan.getId());
        List<UUID> dayIds = days.stream().map(WorkoutDay::getId).toList();
        List<WorkoutExercise> allWe = dayIds.isEmpty() ? List.of() : workoutExerciseRepository.findByWorkoutDayIdInOrderBySortOrderAsc(dayIds);

        Set<UUID> exIds = new HashSet<>();
        for (WorkoutExercise we : allWe) exIds.add(we.getExerciseId());

        Map<UUID, Exercise> exMap = new HashMap<>();
        if (!exIds.isEmpty()) {
            for (Exercise ex : exerciseRepository.findAllById(exIds)) exMap.put(ex.getId(), ex);
        }

        Map<UUID, String> primaryMuscleByEx = new HashMap<>();
        if (!exIds.isEmpty()) {
            Map<UUID, MuscleGroup> mgMap = new HashMap<>();
            for (MuscleGroup mg : muscleGroupRepository.findAll()) mgMap.put(mg.getId(), mg);
            for (ExerciseMuscleGroup link : emgRepository.findByIdExerciseIdIn(exIds)) {
                if ("PRIMARY".equals(link.getRole()) && !primaryMuscleByEx.containsKey(link.getExerciseId())) {
                    MuscleGroup mg = mgMap.get(link.getMuscleGroupId());
                    if (mg != null) primaryMuscleByEx.put(link.getExerciseId(), mg.getName());
                }
            }
        }

        Map<UUID, List<WorkoutExerciseResponse>> weByDay = new HashMap<>();
        for (WorkoutExercise we : allWe) {
            Exercise ex = exMap.get(we.getExerciseId());
            weByDay.computeIfAbsent(we.getWorkoutDayId(), k -> new ArrayList<>())
                    .add(new WorkoutExerciseResponse(
                            we.getId(),
                            we.getExerciseId(),
                            ex != null ? ex.getName() : "Unknown Exercise",
                            primaryMuscleByEx.getOrDefault(we.getExerciseId(), "Full Body"),
                            ex != null ? ex.getTrackingType() : "WEIGHT_REPS",
                            we.getSortOrder(),
                            we.getTargetSets(),
                            we.getTargetRepsMin(),
                            we.getTargetRepsMax(),
                            we.getTargetWeightKg(),
                            we.getRestSeconds(),
                            we.getNotes()
                    ));
        }

        List<WorkoutDayResponse> dayResponses = days.stream()
                .map(d -> new WorkoutDayResponse(
                        d.getId(), d.getName(), d.getDayOrder(), d.getScheduledWeekday(),
                        d.isRestDay(), d.getNotes(), weByDay.getOrDefault(d.getId(), List.of())))
                .toList();

        return new WorkoutPlanDetailResponse(
                plan.getId(), plan.getName(), plan.getDescription(), plan.getGoalFocus(),
                plan.getDifficulty(), plan.getDaysPerWeek(), plan.isTemplate(), plan.isActive(),
                dayResponses, plan.getCreatedAt(), plan.getUpdatedAt());
    }

    private WorkoutPlan requireOwnedMutablePlan(UUID planId, UUID userId) {
        if (planRepository.findByIdAndIsTemplateTrueAndDeletedAtIsNull(planId).isPresent()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Template Immutable",
                    "System templates cannot be modified or deleted. Clone the template first.", "template-immutable");
        }
        return planRepository.findByIdAndUserIdAndDeletedAtIsNull(planId, userId)
                .orElseThrow(this::planNotFound);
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

    private String trimToNull(String val) {
        if (val == null) return null;
        String t = val.trim();
        return t.isEmpty() ? null : t;
    }

    private ApiException planNotFound() {
        return new ApiException(HttpStatus.NOT_FOUND, "Plan Not Found", "Workout plan could not be found.", "plan-not-found");
    }

    private ApiException dayNotFound() {
        return new ApiException(HttpStatus.NOT_FOUND, "Day Not Found", "Workout day could not be found.", "day-not-found");
    }
}
