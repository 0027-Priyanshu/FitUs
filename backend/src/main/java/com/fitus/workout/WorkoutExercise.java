package com.fitus.workout;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(name = "workout_exercises")
public class WorkoutExercise {

    @Id
    private UUID id;

    @Column(name = "workout_day_id", nullable = false)
    private UUID workoutDayId;

    @Column(name = "exercise_id", nullable = false)
    private UUID exerciseId;

    @Column(name = "sort_order", nullable = false)
    private short sortOrder;

    @Column(name = "target_sets", nullable = false)
    private short targetSets;

    @Column(name = "target_reps_min", nullable = false)
    private short targetRepsMin;

    @Column(name = "target_reps_max", nullable = false)
    private short targetRepsMax;

    @Column(name = "target_weight_kg", precision = 6, scale = 2)
    private BigDecimal targetWeightKg;

    @Column(name = "rest_seconds", nullable = false)
    private int restSeconds;

    @Column(length = 255)
    private String notes;

    protected WorkoutExercise() {}

    public WorkoutExercise(
            UUID id,
            UUID workoutDayId,
            UUID exerciseId,
            short sortOrder,
            short targetSets,
            short targetRepsMin,
            short targetRepsMax,
            BigDecimal targetWeightKg,
            int restSeconds,
            String notes
    ) {
        this.id = id;
        this.workoutDayId = workoutDayId;
        this.exerciseId = exerciseId;
        this.sortOrder = sortOrder;
        this.targetSets = targetSets;
        this.targetRepsMin = targetRepsMin;
        this.targetRepsMax = targetRepsMax;
        this.targetWeightKg = targetWeightKg;
        this.restSeconds = restSeconds;
        this.notes = notes;
    }

    public UUID getId() { return id; }
    public UUID getWorkoutDayId() { return workoutDayId; }
    public UUID getExerciseId() { return exerciseId; }
    public short getSortOrder() { return sortOrder; }
    public short getTargetSets() { return targetSets; }
    public short getTargetRepsMin() { return targetRepsMin; }
    public short getTargetRepsMax() { return targetRepsMax; }
    public BigDecimal getTargetWeightKg() { return targetWeightKg; }
    public int getRestSeconds() { return restSeconds; }
    public String getNotes() { return notes; }

    public void setSortOrder(short sortOrder) { this.sortOrder = sortOrder; }
}
