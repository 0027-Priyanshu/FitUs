package com.fitus.common;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface DomainOutboxEventRepository extends JpaRepository<DomainOutboxEvent, UUID> {

    @Query(value = """
            SELECT * FROM domain_outbox_events
            WHERE status = 'PENDING'
              AND event_type = :eventType
              AND available_at <= :now
            ORDER BY created_at ASC
            LIMIT :limit
            FOR UPDATE SKIP LOCKED
            """, nativeQuery = true)
    List<DomainOutboxEvent> claimPendingEvents(
            @Param("eventType") String eventType,
            @Param("now") Instant now,
            @Param("limit") int limit
    );
}
