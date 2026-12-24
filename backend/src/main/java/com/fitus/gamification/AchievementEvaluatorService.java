package com.fitus.gamification;

import com.fitus.analytics.StrengthAnalyticsService;
import com.fitus.common.AuditLogService;
import com.fitus.user.UserXp;
import com.fitus.user.UserXpRepository;
import com.fitus.workout.WorkoutSession;
import com.fitus.workout.WorkoutSessionRepository;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AchievementEvaluatorService {

    private final AchievementRepository achievementRepository;
    private final UserAchievementRepository userAchievementRepository;
    private final UserXpRepository userXpRepository;
    private final WorkoutSessionRepository sessionRepository;
    private final StrengthAnalyticsService strengthAnalyticsService;
    private final XpLevelService xpLevelService;
    private final AuditLogService auditLogService;
    private final Clock clock;

    public AchievementEvaluatorService(
            AchievementRepository achievementRepository,
            UserAchievementRepository userAchievementRepository,
            UserXpRepository userXpRepository,
            WorkoutSessionRepository sessionRepository,
            StrengthAnalyticsService strengthAnalyticsService,
            XpLevelService xpLevelService,
            AuditLogService auditLogService,
            Clock clock
    ) {
        this.achievementRepository = achievementRepository;
        this.userAchievementRepository = userAchievementRepository;
        this.userXpRepository = userXpRepository;
        this.sessionRepository = sessionRepository;
        this.strengthAnalyticsService = strengthAnalyticsService;
        this.xpLevelService = xpLevelService;
        this.auditLogService = auditLogService;
        this.clock = clock;
    }

    public record UserMetricSnapshot(
            int completedWorkouts,
            int dailyStreakLongest,
            int weeklyStreakLongest,
            long totalVolumeKg,
            int personalRecords,
            long estimatedCalories,
            int userLevel
    ) {
        public long valueFor(String metricType) {
            return switch (metricType) {
                case "COMPLETED_WORKOUTS" -> completedWorkouts;
                case "DAILY_STREAK_LONGEST" -> dailyStreakLongest;
                case "WEEKLY_STREAK_LONGEST" -> weeklyStreakLongest;
                case "TOTAL_VOLUME_KG" -> totalVolumeKg;
                case "PERSONAL_RECORDS" -> personalRecords;
                case "ESTIMATED_CALORIES" -> estimatedCalories;
                case "USER_LEVEL" -> userLevel;
                default -> 0L;
            };
        }
    }

    @Transactional(readOnly = true)
    public UserMetricSnapshot computeMetrics(UUID userId) {
        List<WorkoutSession> sessions = sessionRepository.findCompletedInRange(
                userId, LocalDate.of(1970, 1, 1), LocalDate.now(clock).plusDays(1));
        int completedCount = sessions.size();
        BigDecimal totalVolume = sessions.stream()
                .map(WorkoutSession::getTotalVolumeKg)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        long totalCalories = sessions.stream()
                .filter(s -> s.getEstimatedCaloriesKcal() != null)
                .mapToLong(WorkoutSession::getEstimatedCaloriesKcal)
                .sum();

        UserXp userXp = userXpRepository.findById(userId).orElse(null);
        int dailyLongest = userXp != null ? userXp.getDailyStreakLongest() : 0;
        int weeklyLongest = userXp != null ? userXp.getWeeklyStreakLongest() : 0;
        int level = userXp != null ? XpLevelService.calculateLevel(userXp.getTotalXp()) : 1;

        int prCount = strengthAnalyticsService.countPersonalRecordsForUser(userId);

        return new UserMetricSnapshot(
                completedCount,
                dailyLongest,
                weeklyLongest,
                totalVolume.longValue(),
                prCount,
                totalCalories,
                level
        );
    }

    /**
     * Evaluates all seeded achievements for userId; unlocks newly met ones and awards XP once.
     * Already unlocked badges are never revoked.
     */
    @Transactional
    public int evaluateAndUnlock(UUID userId, UserMetricSnapshot snapshot) {
        List<Achievement> catalogue = achievementRepository.findAllByOrderByCategoryAscTargetValueAsc();
        Instant now = clock.instant();
        int unlockedNow = 0;

        for (Achievement ach : catalogue) {
            if (userAchievementRepository.existsByUserIdAndAchievementId(userId, ach.getId())) {
                continue;
            }
            long current = snapshot.valueFor(ach.getMetricType());
            if (current >= ach.getTargetValue()) {
                userAchievementRepository.save(new UserAchievement(UUID.randomUUID(), userId, ach.getId(), now));
                if (ach.getXpReward() > 0) {
                    xpLevelService.awardXp(
                            userId,
                            "ACHIEVEMENT_REWARD",
                            ach.getId(),
                            ach.getXpReward(),
                            "Unlocked achievement: " + ach.getTitle()
                    );
                }
                auditLogService.record(userId, "ACHIEVEMENT_UNLOCKED", "achievements", ach.getId(),
                        Map.of("slug", ach.getSlug(), "xpReward", ach.getXpReward()));
                unlockedNow++;
            }
        }
        return unlockedNow;
    }
}
