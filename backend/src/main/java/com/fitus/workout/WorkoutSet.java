package com.fitus.workout;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "workout_sets")
public class WorkoutSet {

    @Id
    private UUID id;

    @Column(name = "workout_session_id", nullable = false)
    private UUID workoutSessionId;

    @Column(name = "exercise_id")
    private UUID exerciseId;

    @Column(name = "exercise_name_snapshot", nullable = false, length = 120)
    private String exerciseNameSnapshot;

    @Column(name = "set_order", nullable = false)
    private short setOrder;

    @Column(name = "set_type", nullable = false, length = 20)
    private String setType;

    private Short reps;

    @Column(name = "weight_kg", precision = 6, scale = 2)
    private BigDecimal weightKg;

    @Column(name = "duration_seconds")
    private Integer durationSeconds;

    @Column(name = "distance_meters", precision = 8, scale = 2)
    private BigDecimal distanceMeters;

    @Column(precision = 3, scale = 1)
    private BigDecimal rpe;

    @Column(name = "is_completed", nullable = false)
    private boolean isCompleted;

    @Column(name = "completed_at")
    private Instant completedAt;

    @Column(length = 255)
    private String notes;

    protected WorkoutSet() {}

    public WorkoutSet(
            UUID id,
            UUID workoutSessionId,
            UUID exerciseId,
            String exerciseNameSnapshot,
            short setOrder,
            String setType,
            Short reps,
            BigDecimal weightKg,
            Integer durationSeconds,
            BigDecimal distanceMeters,
            BigDecimal rpe,
            boolean isCompleted,
            Instant completedAt,
            String notes
    ) {
        this.id = id;
        this.workoutSessionId = workoutSessionId;
        this.exerciseId = exerciseId;
        this.exerciseNameSnapshot = exerciseNameSnapshot;
        this.setOrder = setOrder;
        this.setType = setType;
        this.reps = reps;
        this.weightKg = weightKg;
        this.durationSeconds = durationSeconds;
        this.distanceMeters = distanceMeters;
        this.rpe = rpe;
        this.isCompleted = isCompleted;
        this.completedAt = completedAt;
        this.notes = notes;
    }

    public UUID getId() { return id; }
    public UUID getWorkoutSessionId() { return workoutSessionId; }
    public UUID getExerciseId() { return exerciseId; }
    public String getExerciseNameSnapshot() { return exerciseNameSnapshot; }
    public short getSetOrder() { return setOrder; }
    public String getSetType() { return setType; }
    public Short getReps() { return reps; }
    public BigDecimal getWeightKg() { return weightKg; }
    public Integer getDurationSeconds() { return durationSeconds; }
    public BigDecimal getDistanceMeters() { return distanceMeters; }
    public BigDecimal getRpe() { return rpe; }
    public boolean isCompleted() { return isCompleted; }
    public Instant getCompletedAt() { return completedAt; }
    public String getNotes() { return notes; }

    public void update(
            short setOrder,
            String setType,
            Short reps,
            BigDecimal weightKg,
            Integer durationSeconds,
            BigDecimal distanceMeters,
            BigDecimal rpe,
            boolean isCompleted,
            Instant completedAt,
            String notes
    ) {
        this.setOrder = setOrder;
        this.setType = setType;
        this.reps = reps;
        this.weightKg = weightKg;
        this.durationSeconds = durationSeconds;
        this.distanceMeters = distanceMeters;
        this.rpe = rpe;
        this.isCompleted = isCompleted;
        this.completedAt = completedAt;
        this.notes = notes;
    }
}
