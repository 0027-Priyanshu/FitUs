package com.fitus.goal;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.FutureOrPresent;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;

public record UpdateGoalRequest(
        @Pattern(
                regexp = "WEIGHT_LOSS|WEIGHT_GAIN|MUSCLE_BUILDING|GENERAL_FITNESS|STRENGTH_IMPROVEMENT|MAINTENANCE",
                message = "Invalid goal type"
        )
        String goalType,

        @Size(max = 120, message = "Title must be at most 120 characters")
        String title,

        @DecimalMin(value = "25.00", message = "Start weight must be at least 25.00 kg")
        @DecimalMax(value = "300.00", message = "Start weight must be at most 300.00 kg")
        BigDecimal startWeightKg,

        @DecimalMin(value = "25.00", message = "Target weight must be at least 25.00 kg")
        @DecimalMax(value = "300.00", message = "Target weight must be at most 300.00 kg")
        BigDecimal targetWeightKg,

        @DecimalMin(value = "0.00", message = "Target weekly rate cannot be negative")
        @DecimalMax(value = "5.00", message = "Target weekly rate must be at most 5.00 kg/week")
        BigDecimal targetWeeklyRateKg,

        @Min(value = 1, message = "Weekly workout target must be between 1 and 7")
        @Max(value = 7, message = "Weekly workout target must be between 1 and 7")
        Short weeklyWorkoutTarget,

        @FutureOrPresent(message = "Target date cannot be in the past")
        LocalDate targetDate,

        @Min(value = 800, message = "Daily calorie target must be at least 800")
        @Max(value = 8000, message = "Daily calorie target must be at most 8000")
        Integer dailyCalorieTarget,

        @Min(value = 0, message = "Protein target cannot be negative")
        @Max(value = 600, message = "Protein target must be at most 600 g")
        Integer proteinTargetG,

        @Min(value = 0, message = "Carbs target cannot be negative")
        @Max(value = 1200, message = "Carbs target must be at most 1200 g")
        Integer carbsTargetG,

        @Min(value = 0, message = "Fat target cannot be negative")
        @Max(value = 400, message = "Fat target must be at most 400 g")
        Integer fatTargetG,

        @Min(value = 500, message = "Water target must be at least 500 ml")
        @Max(value = 10000, message = "Water target must be at most 10000 ml")
        Integer waterTargetMl,

        @Pattern(
                regexp = "ACTIVE|ACHIEVED|PAUSED|ABANDONED",
                message = "Invalid goal status"
        )
        String status,

        Boolean isActive
) {}
