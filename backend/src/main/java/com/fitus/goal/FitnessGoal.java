package com.fitus.goal;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "fitness_goals")
public class FitnessGoal {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "goal_type", nullable = false, length = 30)
    private String goalType;

    @Column(length = 120)
    private String title;

    @Column(name = "start_weight_kg", precision = 5, scale = 2)
    private BigDecimal startWeightKg;

    @Column(name = "target_weight_kg", precision = 5, scale = 2)
    private BigDecimal targetWeightKg;

    @Column(name = "target_weekly_rate_kg", precision = 4, scale = 2)
    private BigDecimal targetWeeklyRateKg;

    @Column(name = "weekly_workout_target")
    private Short weeklyWorkoutTarget;

    @Column(name = "target_date")
    private LocalDate targetDate;

    @Column(name = "daily_calorie_target")
    private Integer dailyCalorieTarget;

    @Column(name = "protein_target_g")
    private Integer proteinTargetG;

    @Column(name = "carbs_target_g")
    private Integer carbsTargetG;

    @Column(name = "fat_target_g")
    private Integer fatTargetG;

    @Column(name = "water_target_ml")
    private Integer waterTargetMl;

    @Column(nullable = false, length = 20)
    private String status;

    @Column(name = "is_active", nullable = false)
    private boolean isActive;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected FitnessGoal() {}

    public FitnessGoal(
            UUID id,
            UUID userId,
            String goalType,
            String title,
            BigDecimal startWeightKg,
            BigDecimal targetWeightKg,
            BigDecimal targetWeeklyRateKg,
            Short weeklyWorkoutTarget,
            LocalDate targetDate,
            Integer dailyCalorieTarget,
            Integer proteinTargetG,
            Integer carbsTargetG,
            Integer fatTargetG,
            Integer waterTargetMl,
            Instant now
    ) {
        this.id = id;
        this.userId = userId;
        this.goalType = goalType;
        this.title = title;
        this.startWeightKg = startWeightKg;
        this.targetWeightKg = targetWeightKg;
        this.targetWeeklyRateKg = targetWeeklyRateKg;
        this.weeklyWorkoutTarget = weeklyWorkoutTarget;
        this.targetDate = targetDate;
        this.dailyCalorieTarget = dailyCalorieTarget;
        this.proteinTargetG = proteinTargetG;
        this.carbsTargetG = carbsTargetG;
        this.fatTargetG = fatTargetG;
        this.waterTargetMl = waterTargetMl;
        this.status = "ACTIVE";
        this.isActive = true;
        this.createdAt = now;
        this.updatedAt = now;
    }

    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public String getGoalType() { return goalType; }
    public String getTitle() { return title; }
    public BigDecimal getStartWeightKg() { return startWeightKg; }
    public BigDecimal getTargetWeightKg() { return targetWeightKg; }
    public BigDecimal getTargetWeeklyRateKg() { return targetWeeklyRateKg; }
    public Short getWeeklyWorkoutTarget() { return weeklyWorkoutTarget; }
    public LocalDate getTargetDate() { return targetDate; }
    public Integer getDailyCalorieTarget() { return dailyCalorieTarget; }
    public Integer getProteinTargetG() { return proteinTargetG; }
    public Integer getCarbsTargetG() { return carbsTargetG; }
    public Integer getFatTargetG() { return fatTargetG; }
    public Integer getWaterTargetMl() { return waterTargetMl; }
    public String getStatus() { return status; }
    public boolean isActive() { return isActive; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    public void deactivate(String newStatus, Instant now) {
        this.status = newStatus;
        this.isActive = false;
        this.updatedAt = now;
    }

    public void update(
            String goalType,
            String title,
            BigDecimal startWeightKg,
            BigDecimal targetWeightKg,
            BigDecimal targetWeeklyRateKg,
            Short weeklyWorkoutTarget,
            LocalDate targetDate,
            Integer dailyCalorieTarget,
            Integer proteinTargetG,
            Integer carbsTargetG,
            Integer fatTargetG,
            Integer waterTargetMl,
            String status,
            Boolean isActive,
            Instant now
    ) {
        if (goalType != null) this.goalType = goalType;
        if (title != null) this.title = title;
        if (startWeightKg != null) this.startWeightKg = startWeightKg;
        if (targetWeightKg != null) this.targetWeightKg = targetWeightKg;
        if (targetWeeklyRateKg != null) this.targetWeeklyRateKg = targetWeeklyRateKg;
        if (weeklyWorkoutTarget != null) this.weeklyWorkoutTarget = weeklyWorkoutTarget;
        if (targetDate != null) this.targetDate = targetDate;
        if (dailyCalorieTarget != null) this.dailyCalorieTarget = dailyCalorieTarget;
        if (proteinTargetG != null) this.proteinTargetG = proteinTargetG;
        if (carbsTargetG != null) this.carbsTargetG = carbsTargetG;
        if (fatTargetG != null) this.fatTargetG = fatTargetG;
        if (waterTargetMl != null) this.waterTargetMl = waterTargetMl;
        if (status != null) this.status = status;
        if (isActive != null) this.isActive = isActive;
        this.updatedAt = now;
    }
}
