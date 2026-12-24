package com.fitus.exercise;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "exercises")
public class Exercise {

    @Id
    private UUID id;

    @Column(unique = true, length = 80)
    private String slug;

    @Column(nullable = false, length = 120)
    private String name;

    private String description;

    private String instructions;

    @Column(length = 255)
    private String tips;

    @Column(nullable = false, length = 30)
    private String category;

    @Column(nullable = false, length = 30)
    private String equipment;

    @Column(nullable = false, length = 20)
    private String difficulty;

    @Column(name = "movement_pattern", length = 40)
    private String movementPattern;

    @Column(name = "tracking_type", nullable = false, length = 25)
    private String trackingType;

    @Column(name = "met_value", precision = 4, scale = 2)
    private BigDecimal metValue;

    @Column(name = "media_url")
    private String mediaUrl;

    @Column(nullable = false, length = 40)
    private String source;

    @Column(name = "license_note", length = 200)
    private String licenseNote;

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

    protected Exercise() {}

    public Exercise(
            UUID id,
            String name,
            String description,
            String instructions,
            String tips,
            String category,
            String equipment,
            String difficulty,
            String movementPattern,
            String trackingType,
            BigDecimal metValue,
            String mediaUrl,
            UUID createdByUserId,
            Instant now
    ) {
        this.id = id;
        this.name = name;
        this.description = description;
        this.instructions = instructions;
        this.tips = tips;
        this.category = category;
        this.equipment = equipment;
        this.difficulty = difficulty;
        this.movementPattern = movementPattern;
        this.trackingType = trackingType;
        this.metValue = metValue;
        this.mediaUrl = mediaUrl;
        this.source = "USER_CREATED";
        this.licenseNote = "Private user-created exercise";
        this.isSystem = false;
        this.createdByUserId = createdByUserId;
        this.createdAt = now;
        this.updatedAt = now;
    }

    public UUID getId() { return id; }
    public String getSlug() { return slug; }
    public String getName() { return name; }
    public String getDescription() { return description; }
    public String getInstructions() { return instructions; }
    public String getTips() { return tips; }
    public String getCategory() { return category; }
    public String getEquipment() { return equipment; }
    public String getDifficulty() { return difficulty; }
    public String getMovementPattern() { return movementPattern; }
    public String getTrackingType() { return trackingType; }
    public BigDecimal getMetValue() { return metValue; }
    public String getMediaUrl() { return mediaUrl; }
    public String getSource() { return source; }
    public String getLicenseNote() { return licenseNote; }
    public boolean isSystem() { return isSystem; }
    public UUID getCreatedByUserId() { return createdByUserId; }
    public Instant getDeletedAt() { return deletedAt; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    public void updateCustom(
            String name,
            String description,
            String instructions,
            String tips,
            String category,
            String equipment,
            String difficulty,
            String movementPattern,
            String trackingType,
            BigDecimal metValue,
            String mediaUrl,
            Instant now
    ) {
        if (name != null) this.name = name;
        if (description != null) this.description = description;
        if (instructions != null) this.instructions = instructions;
        if (tips != null) this.tips = tips;
        if (category != null) this.category = category;
        if (equipment != null) this.equipment = equipment;
        if (difficulty != null) this.difficulty = difficulty;
        if (movementPattern != null) this.movementPattern = movementPattern;
        if (trackingType != null) this.trackingType = trackingType;
        if (metValue != null) this.metValue = metValue;
        if (mediaUrl != null) this.mediaUrl = mediaUrl;
        this.updatedAt = now;
    }

    public void archive(Instant now) {
        this.deletedAt = now;
        this.updatedAt = now;
    }
}
