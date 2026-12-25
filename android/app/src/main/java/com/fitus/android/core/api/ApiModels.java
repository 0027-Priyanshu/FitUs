package com.fitus.android.core.api;

import java.util.List;

/**
 * Shared Retrofit/Gson DTO contracts mirroring the FitUs /api/v1 backend API.
 */
public final class ApiModels {

    private ApiModels() {}

    public static class LoginRequest {
        public final String email;
        public final String password;
        public LoginRequest(String email, String password) {
            this.email = email;
            this.password = password;
        }
    }

    public static class RegisterRequest {
        public final String displayName;
        public final String email;
        public final String password;
        public RegisterRequest(String displayName, String email, String password) {
            this.displayName = displayName;
            this.email = email;
            this.password = password;
        }
    }

    public static class AuthUserSummary {
        public String id;
        public String email;
        public String displayName;
        public boolean emailVerified;
        public boolean onboardingCompleted;
    }

    public static class TokenResponse {
        public String accessToken;
        public long expiresInSeconds;
        public AuthUserSummary user;
    }

    public static class CurrentUser {
        public String id;
        public String email;
        public String displayName;
        public int currentLevel;
        public long totalXp;
        public int dailyStreakCurrent;
        public int weeklyStreakCurrent;
    }

    public static class Profile {
        public String userId;
        public String displayName;
        public Double currentWeightKg;
        public String preferredUnitSystem;
        public String timezone;
        public int weeklyWorkoutTarget;
    }

    public static class PageResponse<T> {
        public List<T> items;
        public int page;
        public int size;
        public long totalItems;
        public int totalPages;
    }

    public static class ScheduleDaySlot {
        public int weekday;
        public String dayLabel;
        public String date;
        public boolean isToday;
        public String status;
        public String workoutDayId;
        public String workoutDayName;
        public int exerciseCount;
    }

    public static class WeeklySchedule {
        public String activePlanId;
        public String activePlanName;
        public List<ScheduleDaySlot> days;
        public ScheduleDaySlot today;
    }

    public static class StartSessionRequest {
        public String id;
        public String workoutPlanId;
        public String workoutDayId;
        public String title;
        public StartSessionRequest(String id, String workoutPlanId, String workoutDayId, String title) {
            this.id = id;
            this.workoutPlanId = workoutPlanId;
            this.workoutDayId = workoutDayId;
            this.title = title;
        }
    }

    public static class WorkoutSet {
        public String id;
        public String exerciseId;
        public String exerciseNameSnapshot;
        public int setOrder;
        public String setType;
        public Integer reps;
        public Double weightKg;
        public Double rpe;
        public boolean isCompleted;
    }

    public static class WorkoutSessionDetail {
        public String id;
        public String title;
        public String status;
        public int durationSeconds;
        public double totalVolumeKg;
        public Integer estimatedCaloriesKcal;
        public List<WorkoutSet> sets;
    }

    public static class UpsertSetRequest {
        public String exerciseId;
        public int setOrder;
        public String setType;
        public Integer reps;
        public Double weightKg;
        public Double rpe;
        public boolean isCompleted;
    }

    public static class CompleteSessionRequest {
        public String notes;
        public Integer rating;
        public CompleteSessionRequest(String notes, Integer rating) {
            this.notes = notes;
            this.rating = rating;
        }
    }

    public static class AnalyticsOverview {
        public String period;
        public int completedWorkouts;
        public int totalDurationSeconds;
        public double totalVolumeKg;
        public Integer estimatedCaloriesKcal;
        public int personalRecordCount;
        public int currentDailyStreak;
        public int longestDailyStreak;
    }

    public static class GamificationSummary {
        public long totalXp;
        public int currentLevel;
        public long xpInCurrentLevel;
        public long xpRequiredForNextLevel;
        public double levelProgressPct;
        public int currentDailyStreak;
        public int currentWeeklyStreak;
        public int unlockedCount;
        public int totalAchievements;
    }

    public static class AchievementItem {
        public String id;
        public String slug;
        public String title;
        public String description;
        public String tier;
        public int xpReward;
        public long currentProgress;
        public int targetValue;
        public boolean unlocked;
    }

    public static class NutritionTotals {
        public double caloriesKcal;
        public double proteinG;
        public double carbsG;
        public double fatG;
    }

    public static class NutritionTargets {
        public int dailyCalorieTarget;
        public int proteinTargetG;
        public int carbsTargetG;
        public int fatTargetG;
        public int waterTargetMl;
    }

    public static class DailyNutrition {
        public String date;
        public NutritionTotals totals;
        public NutritionTargets targets;
        public int waterMl;
    }

    public static class AiStatus {
        public boolean configured;
        public String provider;
        public String model;
        public String message;
    }

    public static class AiConversationSummary {
        public String id;
        public String title;
        public String updatedAt;
    }

    public static class AiMessage {
        public String id;
        public String role;
        public String content;
        public String model;
    }

    public static class AiConversationDetail {
        public String id;
        public String title;
        public List<AiMessage> messages;
    }

    public static class AiSendMessageRequest {
        public final String content;
        public AiSendMessageRequest(String content) {
            this.content = content;
        }
    }

    public static class AiSendMessageResponse {
        public AiMessage userMessage;
        public AiMessage assistantMessage;
    }
}
