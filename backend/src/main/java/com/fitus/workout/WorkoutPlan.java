package com.fitus.workout;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "workout_plans")
public class WorkoutPlan {

    @Id
    private UUID id;

    @Column(name = "user_id")
    private UUID userId;

    @Column(nullable = false, length = 120)
    private String name;

    private String description;

    @Column(name = "goal_focus", length = 60)
    private String goalFocus;

    @Column(nullable = false, length = 20)
    private String difficulty;

    @Column(name = "days_per_week", nullable = false)
    private short daysPerWeek;

    @Column(name = "is_template", nullable = false)
    private boolean isTemplate;

    @Column(name = "is_active", nullable = false)
    private boolean isActive;

    @Column(name = "deleted_at")
    private Instant deletedAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected WorkoutPlan() {}

    public WorkoutPlan(
            UUID id,
            UUID userId,
            String name,
            String description,
            String goalFocus,
            String difficulty,
            short daysPerWeek,
            boolean isActive,
            Instant now
    ) {
        this.id = id;
        this.userId = userId;
        this.name = name;
        this.description = description;
        this.goalFocus = goalFocus;
        this.difficulty = difficulty;
        this.daysPerWeek = daysPerWeek;
        this.isTemplate = false;
        this.isActive = isActive;
        this.createdAt = now;
        this.updatedAt = now;
    }

    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public String getName() { return name; }
    public String getDescription() { return description; }
    public String getGoalFocus() { return goalFocus; }
    public String getDifficulty() { return difficulty; }
    public short getDaysPerWeek() { return daysPerWeek; }
    public boolean isTemplate() { return isTemplate; }
    public boolean isActive() { return isActive; }
    public Instant getDeletedAt() { return deletedAt; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    public void update(
            String name,
            String description,
            String goalFocus,
            String difficulty,
            Short daysPerWeek,
            Boolean isActive,
            Instant now
    ) {
        if (name != null) this.name = name;
        if (description != null) this.description = description;
        if (goalFocus != null) this.goalFocus = goalFocus;
        if (difficulty != null) this.difficulty = difficulty;
        if (daysPerWeek != null) this.daysPerWeek = daysPerWeek;
        if (isActive != null) this.isActive = isActive;
        this.updatedAt = now;
    }

    public void archive(Instant now) {
        this.deletedAt = now;
        this.isActive = false;
        this.updatedAt = now;
    }
}
