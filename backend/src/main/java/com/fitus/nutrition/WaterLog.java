package com.fitus.nutrition;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "water_logs")
public class WaterLog {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "local_date", nullable = false)
    private LocalDate localDate;

    @Column(name = "amount_ml", nullable = false)
    private int amountMl;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected WaterLog() {}

    public WaterLog(UUID id, UUID userId, LocalDate localDate, int amountMl, Instant now) {
        this.id = id;
        this.userId = userId;
        this.localDate = localDate;
        this.amountMl = amountMl;
        this.updatedAt = now;
    }

    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public LocalDate getLocalDate() { return localDate; }
    public int getAmountMl() { return amountMl; }
    public Instant getUpdatedAt() { return updatedAt; }

    public void setAmountMl(int amountMl, Instant now) {
        this.amountMl = Math.max(0, Math.min(20000, amountMl));
        this.updatedAt = now;
    }
}
