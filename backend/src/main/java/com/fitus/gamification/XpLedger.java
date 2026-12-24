package com.fitus.gamification;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "xp_ledger")
public class XpLedger {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "source_type", nullable = false, length = 40)
    private String sourceType;

    @Column(name = "source_id", nullable = false)
    private UUID sourceId;

    @Column(name = "xp_delta", nullable = false)
    private int xpDelta;

    @Column(nullable = false, length = 200)
    private String description;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected XpLedger() {}

    public XpLedger(
            UUID id,
            UUID userId,
            String sourceType,
            UUID sourceId,
            int xpDelta,
            String description,
            Instant createdAt
    ) {
        this.id = id;
        this.userId = userId;
        this.sourceType = sourceType;
        this.sourceId = sourceId;
        this.xpDelta = xpDelta;
        this.description = description;
        this.createdAt = createdAt;
    }

    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public String getSourceType() { return sourceType; }
    public UUID getSourceId() { return sourceId; }
    public int getXpDelta() { return xpDelta; }
    public String getDescription() { return description; }
    public Instant getCreatedAt() { return createdAt; }
}
