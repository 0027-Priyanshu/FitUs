package com.fitus.exercise;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class ExerciseDtos {

    private ExerciseDtos() {}

    public record MuscleGroupResponse(
            UUID id,
            String slug,
            String name,
            String bodyRegion
    ) {
        public static MuscleGroupResponse from(MuscleGroup mg) {
            return new MuscleGroupResponse(mg.getId(), mg.getSlug(), mg.getName(), mg.getBodyRegion());
        }
    }

    public record ExerciseSummaryResponse(
            UUID id,
            String slug,
            String name,
            String category,
            String equipment,
            String difficulty,
            String movementPattern,
            String trackingType,
            BigDecimal metValue,
            boolean isSystem,
            List<String> primaryMuscles,
            List<String> secondaryMuscles
    ) {}

    public record ExerciseDetailResponse(
            UUID id,
            String slug,
            String name,
            String description,
            String instructions,
            String tips,
            String category,
            String equipment,
            String difficulty,
            String movementPattern,
            String trackingType,
            BigDecimal metValue,
            String mediaUrl,
            String source,
            String licenseNote,
            boolean isSystem,
            List<String> primaryMuscles,
            List<String> secondaryMuscles,
            Instant createdAt,
            Instant updatedAt
    ) {}

    public record PageResponse<T>(
            List<T> items,
            int page,
            int size,
            long totalItems,
            int totalPages
    ) {}

    public record CreateExerciseRequest(
            @NotBlank(message = "Exercise name is required")
            @Size(min = 2, max = 120, message = "Exercise name must be 2 to 120 characters")
            String name,

            @Size(max = 1000)
            String description,

            @Size(max = 4000)
            String instructions,

            @Size(max = 255)
            String tips,

            @NotBlank(message = "Category is required")
            @Pattern(regexp = "STRENGTH|CARDIO|MOBILITY|PLYOMETRICS|CALISTHENICS", message = "Invalid category")
            String category,

            @NotBlank(message = "Equipment is required")
            @Pattern(regexp = "BARBELL|DUMBBELL|MACHINE|CABLE|BODYWEIGHT|KETTLEBELL|BAND|OTHER", message = "Invalid equipment")
            String equipment,

            @NotBlank(message = "Difficulty is required")
            @Pattern(regexp = "BEGINNER|INTERMEDIATE|ADVANCED", message = "Invalid difficulty")
            String difficulty,

            @Size(max = 40)
            String movementPattern,

            @Pattern(regexp = "WEIGHT_REPS|BODYWEIGHT_REPS|TIME|DISTANCE_TIME", message = "Invalid tracking type")
            String trackingType,

            @DecimalMin(value = "1.0", message = "MET value must be at least 1.0")
            @DecimalMax(value = "25.0", message = "MET value must be at most 25.0")
            BigDecimal metValue,

            @Size(max = 500)
            String mediaUrl,

            List<String> primaryMuscles,
            List<String> secondaryMuscles
    ) {}

    public record UpdateExerciseRequest(
            @Size(min = 2, max = 120, message = "Exercise name must be 2 to 120 characters")
            String name,

            @Size(max = 1000)
            String description,

            @Size(max = 4000)
            String instructions,

            @Size(max = 255)
            String tips,

            @Pattern(regexp = "STRENGTH|CARDIO|MOBILITY|PLYOMETRICS|CALISTHENICS", message = "Invalid category")
            String category,

            @Pattern(regexp = "BARBELL|DUMBBELL|MACHINE|CABLE|BODYWEIGHT|KETTLEBELL|BAND|OTHER", message = "Invalid equipment")
            String equipment,

            @Pattern(regexp = "BEGINNER|INTERMEDIATE|ADVANCED", message = "Invalid difficulty")
            String difficulty,

            @Size(max = 40)
            String movementPattern,

            @Pattern(regexp = "WEIGHT_REPS|BODYWEIGHT_REPS|TIME|DISTANCE_TIME", message = "Invalid tracking type")
            String trackingType,

            @DecimalMin(value = "1.0", message = "MET value must be at least 1.0")
            @DecimalMax(value = "25.0", message = "MET value must be at most 25.0")
            BigDecimal metValue,

            @Size(max = 500)
            String mediaUrl,

            List<String> primaryMuscles,
            List<String> secondaryMuscles
    ) {}
}
