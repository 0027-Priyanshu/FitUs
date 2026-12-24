package com.fitus.user;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/**
 * Initialized on user registration with Phase 1 dual-streak fields.
 * No streak or XP calculation runs in Phase 3 (deferred to Phase 6).
 */
@Entity
@Table(name = "user_xp")
public class UserXp {

    @Id
    @Column(name = "user_id")
    private UUID userId;

    @Column(name = "total_xp", nullable = false)
    private long totalXp;

    @Column(name = "current_level", nullable = false)
    private int currentLevel;

    @Column(name = "daily_streak_current", nullable = false)
    private int dailyStreakCurrent;

    @Column(name = "daily_streak_longest", nullable = false)
    private int dailyStreakLongest;

    @Column(name = "last_qualifying_local_date")
    private LocalDate lastQualifyingLocalDate;

    @Column(name = "weekly_streak_current", nullable = false)
    private int weeklyStreakCurrent;

    @Column(name = "weekly_streak_longest", nullable = false)
    private int weeklyStreakLongest;

    @Column(name = "last_counted_week_start")
    private LocalDate lastCountedWeekStart;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected UserXp() {}

    public UserXp(UUID userId, Instant now) {
        this.userId = userId;
        this.totalXp = 0L;
        this.currentLevel = 1;
        this.dailyStreakCurrent = 0;
        this.dailyStreakLongest = 0;
        this.weeklyStreakCurrent = 0;
        this.weeklyStreakLongest = 0;
        this.updatedAt = now;
    }

    public UUID getUserId() { return userId; }
    public long getTotalXp() { return totalXp; }
    public int getCurrentLevel() { return currentLevel; }
    public int getDailyStreakCurrent() { return dailyStreakCurrent; }
    public int getDailyStreakLongest() { return dailyStreakLongest; }
    public LocalDate getLastQualifyingLocalDate() { return lastQualifyingLocalDate; }
    public int getWeeklyStreakCurrent() { return weeklyStreakCurrent; }
    public int getWeeklyStreakLongest() { return weeklyStreakLongest; }
    public LocalDate getLastCountedWeekStart() { return lastCountedWeekStart; }
    public Instant getUpdatedAt() { return updatedAt; }

    public void addXpAndSetLevel(long delta, int newLevel, Instant now) {
        this.totalXp = Math.max(0L, this.totalXp + delta);
        this.currentLevel = Math.max(1, newLevel);
        this.updatedAt = now;
    }

    public void updateDailyStreak(int current, int longest, LocalDate lastLocalDate, Instant now) {
        this.dailyStreakCurrent = Math.max(0, current);
        this.dailyStreakLongest = Math.max(this.dailyStreakLongest, longest);
        this.lastQualifyingLocalDate = lastLocalDate;
        this.updatedAt = now;
    }

    public void updateWeeklyStreak(int current, int longest, LocalDate lastWeekStart, Instant now) {
        this.weeklyStreakCurrent = Math.max(0, current);
        this.weeklyStreakLongest = Math.max(this.weeklyStreakLongest, longest);
        this.lastCountedWeekStart = lastWeekStart;
        this.updatedAt = now;
    }
}
