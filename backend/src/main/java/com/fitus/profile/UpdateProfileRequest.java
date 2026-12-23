package com.fitus.profile;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;

public record UpdateProfileRequest(
        @Size(min = 2, max = 100, message = "Display name must be 2 to 100 characters")
        String displayName,

        @Size(max = 500, message = "Avatar URL is too long")
        String avatarUrl,

        @Past(message = "Date of birth must be in the past")
        LocalDate dateOfBirth,

        @Size(max = 30, message = "Gender must be at most 30 characters")
        String gender,

        @DecimalMin(value = "100.00", message = "Height must be at least 100 cm")
        @DecimalMax(value = "250.00", message = "Height must be at most 250 cm")
        BigDecimal heightCm,

        @DecimalMin(value = "25.00", message = "Weight must be at least 25 kg")
        @DecimalMax(value = "300.00", message = "Weight must be at most 300 kg")
        BigDecimal currentWeightKg,

        @Pattern(
                regexp = "SEDENTARY|LIGHT|MODERATE|ACTIVE|VERY_ACTIVE",
                message = "Invalid activity level"
        )
        String activityLevel,

        @Pattern(
                regexp = "BEGINNER|INTERMEDIATE|ADVANCED",
                message = "Invalid experience level"
        )
        String experienceLevel,

        @Size(max = 40, message = "Workout environment must be at most 40 characters")
        String workoutEnvironment,

        @Pattern(
                regexp = "METRIC|IMPERIAL",
                message = "Unit system must be METRIC or IMPERIAL"
        )
        String preferredUnitSystem,

        @Size(max = 64, message = "Timezone identifier is too long")
        String timezone,

        @Pattern(
                regexp = "DARK|LIGHT|SYSTEM",
                message = "Theme preference must be DARK, LIGHT, or SYSTEM"
        )
        String themePreference,

        @Min(value = 1, message = "Weekly workout target must be between 1 and 7")
        @Max(value = 7, message = "Weekly workout target must be between 1 and 7")
        Short weeklyWorkoutTarget,

        Boolean markOnboardingComplete
) {}
