package com.fitus.gamification;

import com.fitus.profile.UserProfile;
import com.fitus.profile.UserProfileRepository;
import com.fitus.user.UserXp;
import com.fitus.user.UserXpRepository;
import com.fitus.workout.WorkoutSessionRepository;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class StreakService {

    private final UserXpRepository userXpRepository;
    private final WorkoutSessionRepository sessionRepository;
    private final UserProfileRepository profileRepository;
    private final Clock clock;

    public StreakService(
            UserXpRepository userXpRepository,
            WorkoutSessionRepository sessionRepository,
            UserProfileRepository profileRepository,
            Clock clock
    ) {
        this.userXpRepository = userXpRepository;
        this.sessionRepository = sessionRepository;
        this.profileRepository = profileRepository;
        this.clock = clock;
    }

    /**
     * Effective displayed daily streak: returns 0 if expired (>1 day since last qualifying date).
     */
    public static int effectiveDailyStreak(UserXp xp, LocalDate today) {
        if (xp == null || xp.getLastQualifyingLocalDate() == null) return 0;
        LocalDate last = xp.getLastQualifyingLocalDate();
        if (last.isBefore(today.minusDays(1))) {
            return 0;
        }
        return xp.getDailyStreakCurrent();
    }

    /**
     * Effective displayed weekly streak: returns 0 if an entire ISO week passed without meeting target.
     */
    public static int effectiveWeeklyStreak(UserXp xp, LocalDate today) {
        if (xp == null || xp.getLastCountedWeekStart() == null) return 0;
        LocalDate thisWeekStart = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate prevWeekStart = thisWeekStart.minusWeeks(1);
        if (xp.getLastCountedWeekStart().isBefore(prevWeekStart)) {
            return 0;
        }
        return xp.getWeeklyStreakCurrent();
    }

    /**
     * Updates daily and ISO-week consistency streaks for a newly completed workout date.
     * Returns true if the ISO weekly target was newly met in this call (eligible for +100 XP bonus).
     */
    @Transactional
    public WeeklyUpdateResult recordCompletedWorkoutDate(UUID userId, LocalDate workoutLocalDate) {
        Instant now = clock.instant();
        UserXp userXp = userXpRepository.findById(userId).orElseGet(() -> new UserXp(userId, now));

        // 1. Consecutive daily streak
        LocalDate lastDate = userXp.getLastQualifyingLocalDate();
        if (lastDate == null) {
            userXp.updateDailyStreak(1, 1, workoutLocalDate, now);
        } else if (workoutLocalDate.equals(lastDate)) {
            // Same-day extra workout: never double increment
        } else if (workoutLocalDate.equals(lastDate.plusDays(1))) {
            int next = userXp.getDailyStreakCurrent() + 1;
            userXp.updateDailyStreak(next, Math.max(next, userXp.getDailyStreakLongest()), workoutLocalDate, now);
        } else if (workoutLocalDate.isAfter(lastDate.plusDays(1))) {
            userXp.updateDailyStreak(1, Math.max(1, userXp.getDailyStreakLongest()), workoutLocalDate, now);
        }

        // 2. ISO-week consistency streak
        int weeklyTarget = profileRepository.findById(userId)
                .map(UserProfile::getWeeklyWorkoutTarget)
                .orElse((short) 4);
        LocalDate weekStart = workoutLocalDate.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate weekEnd = weekStart.plusDays(6);

        boolean weeklyTargetNewlyMet = false;
        LocalDate lastCountedWeek = userXp.getLastCountedWeekStart();
        if (lastCountedWeek == null || weekStart.isAfter(lastCountedWeek)) {
            List<LocalDate> distinctDates = sessionRepository.findDistinctCompletedDatesByUserId(userId);
            long countInWeek = distinctDates.stream()
                    .filter(d -> !d.isBefore(weekStart) && !d.isAfter(weekEnd))
                    .count();
            if (countInWeek >= weeklyTarget) {
                int nextWeekly = (lastCountedWeek != null && weekStart.equals(lastCountedWeek.plusWeeks(1)))
                        ? userXp.getWeeklyStreakCurrent() + 1
                        : 1;
                userXp.updateWeeklyStreak(nextWeekly, Math.max(nextWeekly, userXp.getWeeklyStreakLongest()), weekStart, now);
                weeklyTargetNewlyMet = true;
            }
        }

        userXpRepository.save(userXp);
        return new WeeklyUpdateResult(weeklyTargetNewlyMet, weekStart);
    }

    public record WeeklyUpdateResult(boolean weeklyTargetNewlyMet, LocalDate weekStart) {}
}
