package com.fitus.common;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * Governance table entity for future outbox event publishing (Phases 4-6).
 * Phase 3 provides minimal schema & persistence support only — no async worker yet.
 */
@Entity
@Table(name = "domain_outbox_events")
public class DomainOutboxEvent {

    @Id
    private UUID id;

    @Column(name = "event_type", nullable = false, length = 80)
    private String eventType;

    @Column(name = "aggregate_type", nullable = false, length = 60)
    private String aggregateType;

    @Column(name = "aggregate_id", nullable = false)
    private UUID aggregateId;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    private String payload;

    @Column(nullable = false, length = 20)
    private String status;

    @Column(name = "retry_count", nullable = false)
    private int retryCount;

    @Column(name = "available_at", nullable = false)
    private Instant availableAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "processed_at")
    private Instant processedAt;

    protected DomainOutboxEvent() {}

    public DomainOutboxEvent(
            UUID id,
            String eventType,
            String aggregateType,
            UUID aggregateId,
            String payload,
            Instant now
    ) {
        this.id = id;
        this.eventType = eventType;
        this.aggregateType = aggregateType;
        this.aggregateId = aggregateId;
        this.payload = payload;
        this.status = "PENDING";
        this.retryCount = 0;
        this.availableAt = now;
        this.createdAt = now;
    }

    public UUID getId() { return id; }
    public String getEventType() { return eventType; }
    public String getAggregateType() { return aggregateType; }
    public UUID getAggregateId() { return aggregateId; }
    public String getPayload() { return payload; }
    public String getStatus() { return status; }
    public int getRetryCount() { return retryCount; }

    public void markProcessed(Instant now) {
        this.status = "PROCESSED";
        this.processedAt = now;
    }

    public void recordFailure(Instant now, int maxRetries) {
        this.retryCount += 1;
        if (this.retryCount >= maxRetries) {
            this.status = "FAILED";
            this.processedAt = now;
        } else {
            this.availableAt = now.plusSeconds(30L * this.retryCount);
        }
    }
}
