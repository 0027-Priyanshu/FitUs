package com.fitus.nutrition;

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

public final class NutritionDtos {

    private NutritionDtos() {}

    public record FoodServingResponse(
            UUID id,
            String label,
            BigDecimal grams,
            boolean isDefault
    ) {}

    public record FoodResponse(
            UUID id,
            String slug,
            String name,
            String category,
            String foodState,
            boolean isVegetarian,
            String region,
            BigDecimal caloriesPer100g,
            BigDecimal proteinPer100g,
            BigDecimal carbsPer100g,
            BigDecimal fatPer100g,
            BigDecimal fibrePer100g,
            BigDecimal sugarPer100g,
            String source,
            String sourceNote,
            boolean isSystem,
            List<FoodServingResponse> servings
    ) {}

    public record UpsertFoodRequest(
            @NotBlank @Size(min = 2, max = 140)
            String name,

            @NotBlank @Size(max = 40)
            String category,

            @Pattern(regexp = "RAW|PREPARED")
            String foodState,

            Boolean isVegetarian,

            @Pattern(regexp = "INDIAN|GLOBAL")
            String region,

            @NotNull @DecimalMin("0.0") @DecimalMax("1000.0")
            BigDecimal caloriesPer100g,

            @NotNull @DecimalMin("0.0") @DecimalMax("100.0")
            BigDecimal proteinPer100g,

            @NotNull @DecimalMin("0.0") @DecimalMax("100.0")
            BigDecimal carbsPer100g,

            @NotNull @DecimalMin("0.0") @DecimalMax("100.0")
            BigDecimal fatPer100g,

            @DecimalMin("0.0") @DecimalMax("100.0")
            BigDecimal fibrePer100g,

            @DecimalMin("0.0") @DecimalMax("100.0")
            BigDecimal sugarPer100g,

            @Size(max = 60)
            String servingLabel,

            @DecimalMin("1.0") @DecimalMax("2000.0")
            BigDecimal servingGrams
    ) {}

    public record MealEntryResponse(
            UUID id,
            UUID foodId,
            LocalDate localDate,
            String mealType,
            String customMealLabel,
            String foodNameSnapshot,
            String servingLabelSnapshot,
            BigDecimal quantity,
            BigDecimal grams,
            BigDecimal caloriesKcal,
            BigDecimal proteinG,
            BigDecimal carbsG,
            BigDecimal fatG,
            BigDecimal fibreG,
            BigDecimal sugarG,
            String notes,
            Instant createdAt
    ) {}

    public record LogMealEntryRequest(
            @NotNull
            UUID foodId,

            LocalDate localDate,

            @NotBlank @Pattern(regexp = "BREAKFAST|LUNCH|DINNER|SNACK|CUSTOM")
            String mealType,

            @Size(max = 60)
            String customMealLabel,

            UUID servingId,

            @NotNull @DecimalMin("0.05") @DecimalMax("50.0")
            BigDecimal quantity,

            @DecimalMin("1.0") @DecimalMax("5000.0")
            BigDecimal overrideGrams,

            @Size(max = 255)
            String notes
    ) {}

    public record UpdateMealEntryRequest(
            @NotNull @DecimalMin("0.05") @DecimalMax("50.0")
            BigDecimal quantity,

            @DecimalMin("1.0") @DecimalMax("5000.0")
            BigDecimal grams,

            @Size(max = 255)
            String notes
    ) {}

    public record UpdateWaterRequest(
            LocalDate localDate,

            @Min(0) @Max(20000)
            int amountMl
    ) {}

    public record NutritionTotals(
            BigDecimal caloriesKcal,
            BigDecimal proteinG,
            BigDecimal carbsG,
            BigDecimal fatG,
            BigDecimal fibreG,
            BigDecimal sugarG
    ) {}

    public record NutrientProgress(
            int target,
            BigDecimal consumed,
            BigDecimal remaining,
            BigDecimal completionPct,
            boolean exceeded
    ) {}

    public record NutritionTargetsResponse(
            int dailyCalorieTarget,
            int proteinTargetG,
            int carbsTargetG,
            int fatTargetG,
            int waterTargetMl
    ) {}

    public record UpdateNutritionTargetsRequest(
            @Min(800) @Max(8000)
            int dailyCalorieTarget,

            @Min(20) @Max(500)
            int proteinTargetG,

            @Min(20) @Max(1000)
            int carbsTargetG,

            @Min(10) @Max(400)
            int fatTargetG,

            @Min(500) @Max(10000)
            int waterTargetMl
    ) {}

    public record DailyNutritionResponse(
            LocalDate date,
            NutritionTotals totals,
            NutritionTargetsResponse targets,
            NutrientProgress caloriesProgress,
            NutrientProgress proteinProgress,
            NutrientProgress carbsProgress,
            NutrientProgress fatProgress,
            int waterMl,
            List<MealEntryResponse> entries
    ) {}

    public record NutritionHistoryDayPoint(
            LocalDate date,
            BigDecimal caloriesKcal,
            BigDecimal proteinG,
            BigDecimal carbsG,
            BigDecimal fatG,
            BigDecimal fibreG,
            int entryCount
    ) {}

    public record NutritionHistoryResponse(
            String period,
            LocalDate from,
            LocalDate to,
            int loggedDays,
            BigDecimal avgCaloriesKcal,
            BigDecimal avgProteinG,
            BigDecimal avgCarbsG,
            BigDecimal avgFatG,
            NutritionTargetsResponse targets,
            List<NutritionHistoryDayPoint> days
    ) {}
}
