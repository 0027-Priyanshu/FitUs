package com.fitus.gamification;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class GamificationDtos {

    private GamificationDtos() {}

    public record AchievementItemResponse(
            UUID id,
            String slug,
            String title,
            String description,
            String category,
            String tier,
            String metricType,
            int targetValue,
            long currentProgress,
            BigDecimal progressPct,
            int xpReward,
            String accent,
            boolean unlocked,
            Instant unlockedAt
    ) {}

    public record GamificationSummaryResponse(
            long totalXp,
            int currentLevel,
            long xpInCurrentLevel,
            long xpRequiredForNextLevel,
            BigDecimal levelProgressPct,
            int currentDailyStreak,
            int longestDailyStreak,
            int currentWeeklyStreak,
            int longestWeeklyStreak,
            int unlockedCount,
            int totalAchievements,
            List<AchievementItemResponse> latestUnlocked
    ) {}

    public record XpLedgerItemResponse(
            UUID id,
            String sourceType,
            UUID sourceId,
            int xpDelta,
            String description,
            Instant createdAt
    ) {}
}
