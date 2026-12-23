package com.fitus.profile;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "user_profiles")
public class UserProfile {

    @Id
    @Column(name = "user_id")
    private UUID userId;

    @Column(name = "display_name", nullable = false, length = 100)
    private String displayName;

    @Column(name = "avatar_url")
    private String avatarUrl;

    @Column(name = "date_of_birth")
    private LocalDate dateOfBirth;

    @Column(length = 30)
    private String gender;

    @Column(name = "height_cm", precision = 5, scale = 2)
    private BigDecimal heightCm;

    @Column(name = "current_weight_kg", precision = 5, scale = 2)
    private BigDecimal currentWeightKg;

    @Column(name = "activity_level", length = 30)
    private String activityLevel;

    @Column(name = "experience_level", length = 20)
    private String experienceLevel;

    @Column(name = "workout_environment", length = 40)
    private String workoutEnvironment;

    @Column(name = "preferred_unit_system", nullable = false, length = 10)
    private String preferredUnitSystem;

    @Column(nullable = false, length = 64)
    private String timezone;

    @Column(name = "theme_preference", nullable = false, length = 10)
    private String themePreference;

    @Column(name = "weekly_workout_target", nullable = false)
    private short weeklyWorkoutTarget;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "notification_preferences", nullable = false, columnDefinition = "jsonb")
    private String notificationPreferences;

    @Column(name = "onboarding_completed_at")
    private Instant onboardingCompletedAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected UserProfile() {}

    public UserProfile(UUID userId, String displayName, Instant now) {
        this.userId = userId;
        this.displayName = displayName;
        this.preferredUnitSystem = "METRIC";
        this.timezone = "UTC";
        this.themePreference = "DARK";
        this.weeklyWorkoutTarget = 4;
        this.notificationPreferences =
                "{\"workoutReminders\":true,\"streakAlerts\":true,\"achievementUnlocks\":true,\"weeklySummary\":false}";
        this.createdAt = now;
        this.updatedAt = now;
    }

    public UUID getUserId() { return userId; }
    public String getDisplayName() { return displayName; }
    public String getAvatarUrl() { return avatarUrl; }
    public LocalDate getDateOfBirth() { return dateOfBirth; }
    public String getGender() { return gender; }
    public BigDecimal getHeightCm() { return heightCm; }
    public BigDecimal getCurrentWeightKg() { return currentWeightKg; }
    public String getActivityLevel() { return activityLevel; }
    public String getExperienceLevel() { return experienceLevel; }
    public String getWorkoutEnvironment() { return workoutEnvironment; }
    public String getPreferredUnitSystem() { return preferredUnitSystem; }
    public String getTimezone() { return timezone; }
    public String getThemePreference() { return themePreference; }
    public short getWeeklyWorkoutTarget() { return weeklyWorkoutTarget; }
    public String getNotificationPreferences() { return notificationPreferences; }
    public Instant getOnboardingCompletedAt() { return onboardingCompletedAt; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    public void update(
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
            Short weeklyWorkoutTarget,
            String notificationPreferences,
            Boolean markOnboardingComplete,
            Instant now
    ) {
        if (displayName != null) this.displayName = displayName;
        if (avatarUrl != null) this.avatarUrl = avatarUrl;
        if (dateOfBirth != null) this.dateOfBirth = dateOfBirth;
        if (gender != null) this.gender = gender;
        if (heightCm != null) this.heightCm = heightCm;
        if (currentWeightKg != null) this.currentWeightKg = currentWeightKg;
        if (activityLevel != null) this.activityLevel = activityLevel;
        if (experienceLevel != null) this.experienceLevel = experienceLevel;
        if (workoutEnvironment != null) this.workoutEnvironment = workoutEnvironment;
        if (preferredUnitSystem != null) this.preferredUnitSystem = preferredUnitSystem;
        if (timezone != null) this.timezone = timezone;
        if (themePreference != null) this.themePreference = themePreference;
        if (weeklyWorkoutTarget != null) this.weeklyWorkoutTarget = weeklyWorkoutTarget;
        if (notificationPreferences != null) this.notificationPreferences = notificationPreferences;
        if (Boolean.TRUE.equals(markOnboardingComplete) && this.onboardingCompletedAt == null) {
            this.onboardingCompletedAt = now;
        }
        this.updatedAt = now;
    }

    public void setCurrentWeightKg(BigDecimal weightKg, Instant now) {
        this.currentWeightKg = weightKg;
        this.updatedAt = now;
    }
}
