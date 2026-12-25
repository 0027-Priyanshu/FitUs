package com.fitus.nutrition;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "foods")
public class Food {

    @Id
    private UUID id;

    @Column(unique = true, length = 80)
    private String slug;

    @Column(nullable = false, length = 140)
    private String name;

    @Column(nullable = false, length = 40)
    private String category;

    @Column(name = "food_state", nullable = false, length = 20)
    private String foodState;

    @Column(name = "is_vegetarian", nullable = false)
    private boolean isVegetarian;

    @Column(nullable = false, length = 20)
    private String region;

    @Column(name = "calories_per_100g", nullable = false, precision = 7, scale = 2)
    private BigDecimal caloriesPer100g;

    @Column(name = "protein_per_100g", nullable = false, precision = 7, scale = 2)
    private BigDecimal proteinPer100g;

    @Column(name = "carbs_per_100g", nullable = false, precision = 7, scale = 2)
    private BigDecimal carbsPer100g;

    @Column(name = "fat_per_100g", nullable = false, precision = 7, scale = 2)
    private BigDecimal fatPer100g;

    @Column(name = "fibre_per_100g", nullable = false, precision = 7, scale = 2)
    private BigDecimal fibrePer100g;

    @Column(name = "sugar_per_100g", nullable = false, precision = 7, scale = 2)
    private BigDecimal sugarPer100g;

    @Column(nullable = false, length = 40)
    private String source;

    @Column(name = "source_note", length = 200)
    private String sourceNote;

    @Column(name = "is_system", nullable = false)
    private boolean isSystem;

    @Column(name = "created_by_user_id")
    private UUID createdByUserId;

    @Column(name = "deleted_at")
    private Instant deletedAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected Food() {}

    public Food(
            UUID id,
            String name,
            String category,
            String foodState,
            boolean isVegetarian,
            String region,
            BigDecimal caloriesPer100g,
            BigDecimal proteinPer100g,
            BigDecimal carbsPer100g,
            BigDecimal fatPer100g,
            BigDecimal fibrePer100g,
            BigDecimal sugarPer100g,
            UUID createdByUserId,
            Instant now
    ) {
        this.id = id;
        this.name = name;
        this.category = category;
        this.foodState = foodState;
        this.isVegetarian = isVegetarian;
        this.region = region;
        this.caloriesPer100g = caloriesPer100g;
        this.proteinPer100g = proteinPer100g;
        this.carbsPer100g = carbsPer100g;
        this.fatPer100g = fatPer100g;
        this.fibrePer100g = fibrePer100g;
        this.sugarPer100g = sugarPer100g;
        this.source = "USER_CREATED";
        this.isSystem = false;
        this.createdByUserId = createdByUserId;
        this.createdAt = now;
        this.updatedAt = now;
    }

    public UUID getId() { return id; }
    public String getSlug() { return slug; }
    public String getName() { return name; }
    public String getCategory() { return category; }
    public String getFoodState() { return foodState; }
    public boolean isVegetarian() { return isVegetarian; }
    public String getRegion() { return region; }
    public BigDecimal getCaloriesPer100g() { return caloriesPer100g; }
    public BigDecimal getProteinPer100g() { return proteinPer100g; }
    public BigDecimal getCarbsPer100g() { return carbsPer100g; }
    public BigDecimal getFatPer100g() { return fatPer100g; }
    public BigDecimal getFibrePer100g() { return fibrePer100g; }
    public BigDecimal getSugarPer100g() { return sugarPer100g; }
    public String getSource() { return source; }
    public String getSourceNote() { return sourceNote; }
    public boolean isSystem() { return isSystem; }
    public UUID getCreatedByUserId() { return createdByUserId; }
    public Instant getDeletedAt() { return deletedAt; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    public void updateCustom(
            String name,
            String category,
            String foodState,
            boolean isVegetarian,
            String region,
            BigDecimal caloriesPer100g,
            BigDecimal proteinPer100g,
            BigDecimal carbsPer100g,
            BigDecimal fatPer100g,
            BigDecimal fibrePer100g,
            BigDecimal sugarPer100g,
            Instant now
    ) {
        this.name = name;
        this.category = category;
        this.foodState = foodState;
        this.isVegetarian = isVegetarian;
        this.region = region;
        this.caloriesPer100g = caloriesPer100g;
        this.proteinPer100g = proteinPer100g;
        this.carbsPer100g = carbsPer100g;
        this.fatPer100g = fatPer100g;
        this.fibrePer100g = fibrePer100g;
        this.sugarPer100g = sugarPer100g;
        this.updatedAt = now;
    }

    public void archive(Instant now) {
        this.deletedAt = now;
        this.updatedAt = now;
    }
}
