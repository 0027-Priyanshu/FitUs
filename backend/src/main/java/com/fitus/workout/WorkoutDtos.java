package com.fitus.workout;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class WorkoutDtos {

    private WorkoutDtos() {}

    // ---- Plans, Days, Exercises (4.3) ----

    public record WorkoutExerciseResponse(
            UUID id,
            UUID exerciseId,
            String exerciseName,
            String primaryMuscle,
            String trackingType,
            short sortOrder,
            short targetSets,
            short targetRepsMin,
            short targetRepsMax,
            BigDecimal targetWeightKg,
            int restSeconds,
            String notes
    ) {}

    public record WorkoutDayResponse(
            UUID id,
            String name,
            short dayOrder,
            Short scheduledWeekday,
            boolean isRestDay,
            String notes,
            List<WorkoutExerciseResponse> exercises
    ) {}

    public record WorkoutPlanSummaryResponse(
            UUID id,
            String name,
            String description,
            String goalFocus,
            String difficulty,
            short daysPerWeek,
            boolean isTemplate,
            boolean isActive,
            int dayCount,
            int exerciseCount,
            Instant createdAt,
            Instant updatedAt
    ) {}

    public record WorkoutPlanDetailResponse(
            UUID id,
            String name,
            String description,
            String goalFocus,
            String difficulty,
            short daysPerWeek,
            boolean isTemplate,
            boolean isActive,
            List<WorkoutDayResponse> days,
            Instant createdAt,
            Instant updatedAt
    ) {}

    public record PlanExerciseInput(
            @NotNull(message = "Exercise ID is required")
            UUID exerciseId,

            @Min(1) @Max(30)
            short targetSets,

            @Min(1) @Max(200)
            short targetRepsMin,

            @Min(1) @Max(200)
            short targetRepsMax,

            @DecimalMin("0.00") @DecimalMax("1000.00")
            BigDecimal targetWeightKg,

            @Min(0) @Max(900)
            int restSeconds,

            @Size(max = 255)
            String notes
    ) {}

    public record PlanDayInput(
            @NotBlank(message = "Day name is required")
            @Size(max = 100)
            String name,

            @Min(1) @Max(7)
            Short scheduledWeekday,

            Boolean isRestDay,

            @Size(max = 255)
            String notes,

            List<@Valid PlanExerciseInput> exercises
    ) {}

    public record CreateWorkoutPlanRequest(
            @NotBlank(message = "Plan name is required")
            @Size(min = 2, max = 120)
            String name,

            @Size(max = 2000)
            String description,

            @Size(max = 60)
            String goalFocus,

            @Pattern(regexp = "BEGINNER|INTERMEDIATE|ADVANCED", message = "Invalid difficulty")
            String difficulty,

            @Min(1) @Max(7)
            Short daysPerWeek,

            Boolean isActive,

            List<@Valid PlanDayInput> days
    ) {}

    public record UpdateWorkoutPlanRequest(
            @Size(min = 2, max = 120)
            String name,

            @Size(max = 2000)
            String description,

            @Size(max = 60)
            String goalFocus,

            @Pattern(regexp = "BEGINNER|INTERMEDIATE|ADVANCED", message = "Invalid difficulty")
            String difficulty,

            @Min(1) @Max(7)
            Short daysPerWeek,

            Boolean isActive
    ) {}

    public record ReorderExercisesRequest(
            @NotNull(message = "Exercises list is required")
            List<@Valid PlanExerciseInput> exercises
    ) {}

    // ---- Scheduling (4.4) ----

    public record UpdateDayScheduleRequest(
            @Min(value = 1, message = "Weekday must be between 1 (Monday) and 7 (Sunday)")
            @Max(value = 7, message = "Weekday must be between 1 (Monday) and 7 (Sunday)")
            Short scheduledWeekday,

            Boolean isRestDay,

            @Size(max = 255)
            String notes
    ) {}

    public record ScheduleDaySlot(
            int weekday,
            String dayLabel,
            LocalDate date,
            boolean isToday,
            String status, // WORKOUT | REST | UNSCHEDULED
            UUID workoutDayId,
            String workoutDayName,
            int exerciseCount
    ) {}

    public record WeeklyScheduleResponse(
            LocalDate weekStart,
            LocalDate todayDate,
            UUID activePlanId,
            String activePlanName,
            List<ScheduleDaySlot> days,
            ScheduleDaySlot today
    ) {}

    // ---- Active Sessions & Sets (4.5 & 4.6) ----

    public record StartWorkoutSessionRequest(
            UUID id, // Optional client-generated UUID for idempotency
            UUID workoutPlanId,
            UUID workoutDayId,
            @Size(max = 120)
            String title
    ) {}

    public record UpsertWorkoutSetRequest(
            @NotNull(message = "Exercise ID is required")
            UUID exerciseId,

            @Min(1) @Max(100)
            short setOrder,

            @Pattern(regexp = "WARMUP|WORKING|DROPSET|FAILURE", message = "Invalid set type")
            String setType,

            @Min(0) @Max(500)
            Short reps,

            @DecimalMin("0.00") @DecimalMax("1000.00")
            BigDecimal weightKg,

            @Min(0) @Max(14400)
            Integer durationSeconds,

            @DecimalMin("0.00") @DecimalMax("100000.00")
            BigDecimal distanceMeters,

            @DecimalMin("1.0") @DecimalMax("10.0")
            BigDecimal rpe,

            Boolean isCompleted,

            @Size(max = 255)
            String notes
    ) {}

    public record CompleteSessionRequest(
            @Size(max = 2000)
            String notes,

            @Min(1) @Max(5)
            Short rating
    ) {}

    public record WorkoutSetResponse(
            UUID id,
            UUID exerciseId,
            String exerciseNameSnapshot,
            short setOrder,
            String setType,
            Short reps,
            BigDecimal weightKg,
            Integer durationSeconds,
            BigDecimal distanceMeters,
            BigDecimal rpe,
            boolean isCompleted,
            Instant completedAt,
            String notes
    ) {}

    public record WorkoutSessionDetailResponse(
            UUID id,
            UUID workoutPlanId,
            UUID workoutDayId,
            String title,
            String status,
            Instant startedAt,
            Instant pausedAt,
            int totalPausedSeconds,
            Instant completedAt,
            LocalDate localDate,
            int durationSeconds,
            BigDecimal totalVolumeKg,
            Integer estimatedCaloriesKcal,
            String notes,
            Short rating,
            Long version,
            List<WorkoutSetResponse> sets
    ) {}

    // ---- Workout History (4.7) ----

    public record WorkoutHistorySummaryResponse(
            UUID id,
            UUID workoutPlanId,
            String title,
            String status,
            Instant startedAt,
            Instant completedAt,
            LocalDate localDate,
            int durationSeconds,
            BigDecimal totalVolumeKg,
            long completedSetCount,
            long exerciseCount,
            Integer estimatedCaloriesKcal,
            Short rating,
            String notes
    ) {}

    public record UpdateWorkoutHistoryRequest(
            @Size(min = 1, max = 120, message = "Title must be between 1 and 120 characters")
            String title,

            @Size(max = 2000, message = "Notes must be at most 2000 characters")
            String notes,

            @Min(value = 1, message = "Rating must be between 1 and 5")
            @Max(value = 5, message = "Rating must be between 1 and 5")
            Short rating
    ) {}
}
