package com.fitus.workout;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "workout_days")
public class WorkoutDay {

    @Id
    private UUID id;

    @Column(name = "workout_plan_id", nullable = false)
    private UUID workoutPlanId;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(name = "day_order", nullable = false)
    private short dayOrder;

    @Column(name = "scheduled_weekday")
    private Short scheduledWeekday;

    @Column(name = "is_rest_day", nullable = false)
    private boolean isRestDay;

    @Column(length = 255)
    private String notes;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected WorkoutDay() {}

    public WorkoutDay(
            UUID id,
            UUID workoutPlanId,
            String name,
            short dayOrder,
            Short scheduledWeekday,
            boolean isRestDay,
            String notes,
            Instant now
    ) {
        this.id = id;
        this.workoutPlanId = workoutPlanId;
        this.name = name;
        this.dayOrder = dayOrder;
        this.scheduledWeekday = scheduledWeekday;
        this.isRestDay = isRestDay;
        this.notes = notes;
        this.createdAt = now;
        this.updatedAt = now;
    }

    public UUID getId() { return id; }
    public UUID getWorkoutPlanId() { return workoutPlanId; }
    public String getName() { return name; }
    public short getDayOrder() { return dayOrder; }
    public Short getScheduledWeekday() { return scheduledWeekday; }
    public boolean isRestDay() { return isRestDay; }
    public String getNotes() { return notes; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    public void updateSchedule(Short scheduledWeekday, Boolean isRestDay, String notes, Instant now) {
        this.scheduledWeekday = scheduledWeekday;
        if (isRestDay != null) {
            this.isRestDay = isRestDay;
        }
        if (notes != null) {
            this.notes = notes;
        }
        this.updatedAt = now;
    }

    public void setScheduledWeekday(Short weekday, Instant now) {
        this.scheduledWeekday = weekday;
        this.updatedAt = now;
    }
}
