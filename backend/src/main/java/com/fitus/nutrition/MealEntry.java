package com.fitus.nutrition;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "meal_entries")
public class MealEntry {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "food_id")
    private UUID foodId;

    @Column(name = "local_date", nullable = false)
    private LocalDate localDate;

    @Column(name = "meal_type", nullable = false, length = 20)
    private String mealType;

    @Column(name = "custom_meal_label", length = 60)
    private String customMealLabel;

    @Column(name = "food_name_snapshot", nullable = false, length = 140)
    private String foodNameSnapshot;

    @Column(name = "serving_label_snapshot", nullable = false, length = 60)
    private String servingLabelSnapshot;

    @Column(nullable = false, precision = 7, scale = 2)
    private BigDecimal quantity;

    @Column(nullable = false, precision = 7, scale = 2)
    private BigDecimal grams;

    @Column(name = "calories_kcal", nullable = false, precision = 8, scale = 2)
    private BigDecimal caloriesKcal;

    @Column(name = "protein_g", nullable = false, precision = 7, scale = 2)
    private BigDecimal proteinG;

    @Column(name = "carbs_g", nullable = false, precision = 7, scale = 2)
    private BigDecimal carbsG;

    @Column(name = "fat_g", nullable = false, precision = 7, scale = 2)
    private BigDecimal fatG;

    @Column(name = "fibre_g", nullable = false, precision = 7, scale = 2)
    private BigDecimal fibreG;

    @Column(name = "sugar_g", nullable = false, precision = 7, scale = 2)
    private BigDecimal sugarG;

    @Column(length = 255)
    private String notes;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected MealEntry() {}

    public MealEntry(
            UUID id,
            UUID userId,
            UUID foodId,
            LocalDate localDate,
            String mealType,
            String customMealLabel,
            String foodNameSnapshot,
            String servingLabelSnapshot,
            BigDecimal quantity,
            BigDecimal grams,
            BigDecimal caloriesKcal,
            BigDecimal proteinG,
            BigDecimal carbsG,
            BigDecimal fatG,
            BigDecimal fibreG,
            BigDecimal sugarG,
            String notes,
            Instant now
    ) {
        this.id = id;
        this.userId = userId;
        this.foodId = foodId;
        this.localDate = localDate;
        this.mealType = mealType;
        this.customMealLabel = customMealLabel;
        this.foodNameSnapshot = foodNameSnapshot;
        this.servingLabelSnapshot = servingLabelSnapshot;
        this.quantity = quantity;
        this.grams = grams;
        this.caloriesKcal = caloriesKcal;
        this.proteinG = proteinG;
        this.carbsG = carbsG;
        this.fatG = fatG;
        this.fibreG = fibreG;
        this.sugarG = sugarG;
        this.notes = notes;
        this.createdAt = now;
        this.updatedAt = now;
    }

    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public UUID getFoodId() { return foodId; }
    public LocalDate getLocalDate() { return localDate; }
    public String getMealType() { return mealType; }
    public String getCustomMealLabel() { return customMealLabel; }
    public String getFoodNameSnapshot() { return foodNameSnapshot; }
    public String getServingLabelSnapshot() { return servingLabelSnapshot; }
    public BigDecimal getQuantity() { return quantity; }
    public BigDecimal getGrams() { return grams; }
    public BigDecimal getCaloriesKcal() { return caloriesKcal; }
    public BigDecimal getProteinG() { return proteinG; }
    public BigDecimal getCarbsG() { return carbsG; }
    public BigDecimal getFatG() { return fatG; }
    public BigDecimal getFibreG() { return fibreG; }
    public BigDecimal getSugarG() { return sugarG; }
    public String getNotes() { return notes; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    public void updateQuantityAndSnapshot(
            BigDecimal quantity,
            BigDecimal grams,
            BigDecimal caloriesKcal,
            BigDecimal proteinG,
            BigDecimal carbsG,
            BigDecimal fatG,
            BigDecimal fibreG,
            BigDecimal sugarG,
            String notes,
            Instant now
    ) {
        this.quantity = quantity;
        this.grams = grams;
        this.caloriesKcal = caloriesKcal;
        this.proteinG = proteinG;
        this.carbsG = carbsG;
        this.fatG = fatG;
        this.fibreG = fibreG;
        this.sugarG = sugarG;
        this.notes = notes;
        this.updatedAt = now;
    }
}
