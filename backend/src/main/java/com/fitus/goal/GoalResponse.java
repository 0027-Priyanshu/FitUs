package com.fitus.goal;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record GoalResponse(
        UUID id,
        String goalType,
        String title,
        BigDecimal startWeightKg,
        BigDecimal targetWeightKg,
        BigDecimal targetWeeklyRateKg,
        Short weeklyWorkoutTarget,
        LocalDate targetDate,
        Integer dailyCalorieTarget,
        Integer proteinTargetG,
        Integer carbsTargetG,
        Integer fatTargetG,
        Integer waterTargetMl,
        String status,
        boolean isActive,
        Instant createdAt,
        Instant updatedAt
) {
    public static GoalResponse from(FitnessGoal goal) {
        return new GoalResponse(
                goal.getId(),
                goal.getGoalType(),
                goal.getTitle(),
                goal.getStartWeightKg(),
                goal.getTargetWeightKg(),
                goal.getTargetWeeklyRateKg(),
                goal.getWeeklyWorkoutTarget(),
                goal.getTargetDate(),
                goal.getDailyCalorieTarget(),
                goal.getProteinTargetG(),
                goal.getCarbsTargetG(),
                goal.getFatTargetG(),
                goal.getWaterTargetMl(),
                goal.getStatus(),
                goal.isActive(),
                goal.getCreatedAt(),
                goal.getUpdatedAt()
        );
    }
}
