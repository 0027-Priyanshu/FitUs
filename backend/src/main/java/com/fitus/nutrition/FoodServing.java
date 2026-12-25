package com.fitus.nutrition;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(name = "food_servings")
public class FoodServing {

    @Id
    private UUID id;

    @Column(name = "food_id", nullable = false)
    private UUID foodId;

    @Column(nullable = false, length = 60)
    private String label;

    @Column(nullable = false, precision = 7, scale = 2)
    private BigDecimal grams;

    @Column(name = "is_default", nullable = false)
    private boolean isDefault;

    protected FoodServing() {}

    public FoodServing(UUID id, UUID foodId, String label, BigDecimal grams, boolean isDefault) {
        this.id = id;
        this.foodId = foodId;
        this.label = label;
        this.grams = grams;
        this.isDefault = isDefault;
    }

    public UUID getId() { return id; }
    public UUID getFoodId() { return foodId; }
    public String getLabel() { return label; }
    public BigDecimal getGrams() { return grams; }
    public boolean isDefault() { return isDefault; }
}
