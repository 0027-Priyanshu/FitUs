package com.fitus.workout;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "workout_sessions")
public class WorkoutSession {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "workout_plan_id")
    private UUID workoutPlanId;

    @Column(name = "workout_day_id")
    private UUID workoutDayId;

    @Column(nullable = false, length = 120)
    private String title;

    @Column(nullable = false, length = 20)
    private String status;

    @Column(name = "started_at", nullable = false)
    private Instant startedAt;

    @Column(name = "paused_at")
    private Instant pausedAt;

    @Column(name = "total_paused_seconds", nullable = false)
    private int totalPausedSeconds;

    @Column(name = "completed_at")
    private Instant completedAt;

    @Column(name = "local_date", nullable = false)
    private LocalDate localDate;

    @Column(name = "duration_seconds", nullable = false)
    private int durationSeconds;

    @Column(name = "total_volume_kg", nullable = false, precision = 10, scale = 2)
    private BigDecimal totalVolumeKg;

    @Column(name = "estimated_calories_kcal")
    private Integer estimatedCaloriesKcal;

    private String notes;

    private Short rating;

    @Version
    @Column(nullable = false)
    private Long version;

    @Column(name = "deleted_at")
    private Instant deletedAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected WorkoutSession() {}

    public WorkoutSession(
            UUID id,
            UUID userId,
            UUID workoutPlanId,
            UUID workoutDayId,
            String title,
            LocalDate localDate,
            Instant now
    ) {
        this.id = id;
        this.userId = userId;
        this.workoutPlanId = workoutPlanId;
        this.workoutDayId = workoutDayId;
        this.title = title;
        this.status = "IN_PROGRESS";
        this.startedAt = now;
        this.totalPausedSeconds = 0;
        this.localDate = localDate;
        this.durationSeconds = 0;
        this.totalVolumeKg = BigDecimal.ZERO;
        this.createdAt = now;
        this.updatedAt = now;
    }

    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public UUID getWorkoutPlanId() { return workoutPlanId; }
    public UUID getWorkoutDayId() { return workoutDayId; }
    public String getTitle() { return title; }
    public String getStatus() { return status; }
    public Instant getStartedAt() { return startedAt; }
    public Instant getPausedAt() { return pausedAt; }
    public int getTotalPausedSeconds() { return totalPausedSeconds; }
    public Instant getCompletedAt() { return completedAt; }
    public LocalDate getLocalDate() { return localDate; }
    public int getDurationSeconds() { return durationSeconds; }
    public BigDecimal getTotalVolumeKg() { return totalVolumeKg; }
    public Integer getEstimatedCaloriesKcal() { return estimatedCaloriesKcal; }
    public String getNotes() { return notes; }
    public Short getRating() { return rating; }
    public Long getVersion() { return version; }
    public Instant getDeletedAt() { return deletedAt; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    public void pause(Instant now) {
        this.status = "PAUSED";
        this.pausedAt = now;
        this.updatedAt = now;
    }

    public void resume(Instant now) {
        if (this.pausedAt != null && now.isAfter(this.pausedAt)) {
            long delta = now.getEpochSecond() - this.pausedAt.getEpochSecond();
            this.totalPausedSeconds += (int) Math.max(0, delta);
        }
        this.pausedAt = null;
        this.status = "IN_PROGRESS";
        this.updatedAt = now;
    }

    public void abandon(Instant now) {
        if ("PAUSED".equals(this.status) && this.pausedAt != null && now.isAfter(this.pausedAt)) {
            long delta = now.getEpochSecond() - this.pausedAt.getEpochSecond();
            this.totalPausedSeconds += (int) Math.max(0, delta);
            this.pausedAt = null;
        }
        this.status = "ABANDONED";
        this.updatedAt = now;
    }

    public void complete(
            Instant now,
            int activeDurationSeconds,
            BigDecimal totalVolumeKg,
            Integer estimatedCaloriesKcal,
            String notes,
            Short rating
    ) {
        this.status = "COMPLETED";
        this.pausedAt = null;
        this.completedAt = now;
        this.durationSeconds = Math.max(0, activeDurationSeconds);
        this.totalVolumeKg = totalVolumeKg;
        this.estimatedCaloriesKcal = estimatedCaloriesKcal;
        if (notes != null) this.notes = notes;
        if (rating != null) this.rating = rating;
        this.updatedAt = now;
    }

    public void updateHistoryMetadata(String title, String notes, Short rating, Instant now) {
        if (title != null && !title.isBlank()) {
            this.title = title;
        }
        this.notes = notes;
        this.rating = rating;
        this.updatedAt = now;
    }

    public void softDelete(Instant now) {
        this.deletedAt = now;
        this.updatedAt = now;
    }
}
