package com.fitus.profile;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record ProfileResponse(
        UUID userId,
        String displayName,
        String avatarUrl,
        LocalDate dateOfBirth,
        String gender,
        BigDecimal heightCm,
        BigDecimal currentWeightKg,
        String activityLevel,
        String experienceLevel,
        String workoutEnvironment,
        String preferredUnitSystem,
        String timezone,
        String themePreference,
        short weeklyWorkoutTarget,
        String notificationPreferences,
        Instant onboardingCompletedAt,
        Instant createdAt,
        Instant updatedAt
) {
    public static ProfileResponse from(UserProfile profile) {
        return new ProfileResponse(
                profile.getUserId(),
                profile.getDisplayName(),
                profile.getAvatarUrl(),
                profile.getDateOfBirth(),
                profile.getGender(),
                profile.getHeightCm(),
                profile.getCurrentWeightKg(),
                profile.getActivityLevel(),
                profile.getExperienceLevel(),
                profile.getWorkoutEnvironment(),
                profile.getPreferredUnitSystem(),
                profile.getTimezone(),
                profile.getThemePreference(),
                profile.getWeeklyWorkoutTarget(),
                profile.getNotificationPreferences(),
                profile.getOnboardingCompletedAt(),
                profile.getCreatedAt(),
                profile.getUpdatedAt()
        );
    }
}
