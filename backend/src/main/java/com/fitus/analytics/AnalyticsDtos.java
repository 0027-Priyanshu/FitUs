package com.fitus.analytics;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class AnalyticsDtos {

    private AnalyticsDtos() {}

    // ---- 5.2 Body & Weight Progress ----

    public record WeightPoint(
            LocalDate date,
            BigDecimal weightKg,
            BigDecimal bodyFatPct
    ) {}

    public record GoalProgressSummary(
            UUID goalId,
            String goalType,
            String title,
            BigDecimal startWeightKg,
            BigDecimal targetWeightKg,
            BigDecimal currentWeightKg,
            BigDecimal remainingKg,
            BigDecimal completionPct, // null when mathematically undefined
            LocalDate targetDate
    ) {}

    public record BodyProgressResponse(
            String period,
            LocalDate from,
            LocalDate to,
            BigDecimal currentWeightKg,
            BigDecimal change7dKg,
            BigDecimal change30dKg,
            BigDecimal periodChangeKg,
            boolean hasBodyFatData,
            boolean sufficientData,
            List<WeightPoint> series,
            GoalProgressSummary goalProgress
    ) {}

    // ---- 5.3 Strength & Personal Records ----

    public record StrengthExerciseOption(
            UUID exerciseId,
            String exerciseName,
            String trackingType,
            boolean isBodyweight,
            long completedSetCount,
            LocalDate lastPerformedDate
    ) {}

    public record StrengthSessionPoint(
            UUID sessionId,
            LocalDate date,
            BigDecimal bestWeightKg,
            Short bestReps,
            BigDecimal estimated1RmKg,
            BigDecimal sessionVolumeKg
    ) {}

    public record PersonalRecordItem(
            UUID exerciseId,
            String exerciseName,
            String recordType, // MAX_WEIGHT | EST_1RM | MAX_SESSION_VOLUME
            BigDecimal value,
            String unit, // kg | kg-vol
            Short reps,
            LocalDate achievedDate,
            UUID sessionId
    ) {}

    public record ExerciseStrengthResponse(
            UUID exerciseId,
            String exerciseName,
            String trackingType,
            boolean isBodyweight,
            String period,
            LocalDate from,
            LocalDate to,
            BigDecimal bestWeightKg,
            Short bestReps,
            BigDecimal bestEstimated1RmKg,
            boolean sufficientData,
            List<StrengthSessionPoint> series,
            List<PersonalRecordItem> personalRecords
    ) {}

    // ---- 5.4 Workout Analytics ----

    public record AnalyticsOverviewResponse(
            String period,
            LocalDate from,
            LocalDate to,
            int completedWorkouts,
            int totalDurationSeconds,
            BigDecimal totalVolumeKg,
            Integer estimatedCaloriesKcal,
            int personalRecordCount,
            int currentDailyStreak,
            int longestDailyStreak
    ) {}

    public record WorkoutBucketPoint(
            LocalDate bucketStart,
            String label,
            int workoutCount,
            int durationSeconds,
            BigDecimal volumeKg
    ) {}

    public record WorkoutAnalyticsResponse(
            String period,
            LocalDate from,
            LocalDate to,
            int completedWorkouts,
            int totalDurationSeconds,
            BigDecimal totalVolumeKg,
            BigDecimal averageWorkoutsPerWeek,
            int weeklyWorkoutTarget,
            int currentWeekWorkouts,
            int currentDailyStreak,
            int longestDailyStreak,
            boolean sufficientData,
            List<WorkoutBucketPoint> series
    ) {}

    public record MuscleContributionItem(
            String slug,
            String name,
            String bodyRegion,
            BigDecimal weightedSets, // primary=1.0, secondary=0.5
            BigDecimal percentage,
            long primarySets,
            long secondarySets,
            BigDecimal weightedVolumeKg
    ) {}

    public record MuscleAnalyticsResponse(
            String period,
            LocalDate from,
            LocalDate to,
            BigDecimal totalWeightedSets,
            boolean sufficientData,
            List<MuscleContributionItem> muscles
    ) {}

    // ---- 5.5 Advanced Fitness Insights ----

    public record PeriodComparison(
            String label, // WEEKLY | MONTHLY
            LocalDate currentFrom,
            LocalDate currentTo,
            LocalDate previousFrom,
            LocalDate previousTo,
            int currentWorkouts,
            int previousWorkouts,
            int workoutDelta,
            BigDecimal currentVolumeKg,
            BigDecimal previousVolumeKg,
            BigDecimal volumeDeltaKg,
            BigDecimal volumeChangePct, // null when previous == 0
            int currentDurationSeconds,
            int previousDurationSeconds,
            int durationDeltaSeconds
    ) {}

    public record InsightItem(
            String type, // CONSISTENCY | VOLUME | MUSCLE_BALANCE | PLATEAU | WEIGHT
            String title,
            String explanation,
            String metric,
            String periodWindow,
            String dataSufficiency // SUFFICIENT | INSUFFICIENT
    ) {}

    public record InsightsResponse(
            PeriodComparison weeklyComparison,
            PeriodComparison monthlyComparison,
            boolean sufficientData,
            List<InsightItem> insights,
            Instant generatedAt
    ) {}
}
