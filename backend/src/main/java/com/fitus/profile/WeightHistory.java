package com.fitus.profile;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "weight_history")
public class WeightHistory {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "weight_kg", nullable = false, precision = 5, scale = 2)
    private BigDecimal weightKg;

    @Column(name = "body_fat_pct", precision = 4, scale = 1)
    private BigDecimal bodyFatPct;

    @Column(name = "recorded_date", nullable = false)
    private LocalDate recordedDate;

    @Column(name = "recorded_at", nullable = false)
    private Instant recordedAt;

    @Column(nullable = false, length = 20)
    private String source;

    @Column(length = 255)
    private String notes;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected WeightHistory() {}

    public WeightHistory(
            UUID id,
            UUID userId,
            BigDecimal weightKg,
            BigDecimal bodyFatPct,
            LocalDate recordedDate,
            String source,
            String notes,
            Instant now
    ) {
        this.id = id;
        this.userId = userId;
        this.weightKg = weightKg;
        this.bodyFatPct = bodyFatPct;
        this.recordedDate = recordedDate;
        this.recordedAt = now;
        this.source = source;
        this.notes = notes;
        this.createdAt = now;
    }

    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public BigDecimal getWeightKg() { return weightKg; }
    public BigDecimal getBodyFatPct() { return bodyFatPct; }
    public LocalDate getRecordedDate() { return recordedDate; }
    public Instant getRecordedAt() { return recordedAt; }
    public String getSource() { return source; }
    public String getNotes() { return notes; }
}
