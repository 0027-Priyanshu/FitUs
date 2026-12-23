package com.fitus.common;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Clock;
import java.util.Map;
import java.util.UUID;
import org.slf4j.MDC;
import org.springframework.stereotype.Service;

@Service
public class AuditLogService {

    private final AuditLogRepository auditLogRepository;
    private final ObjectMapper objectMapper;
    private final Clock clock;

    public AuditLogService(
            AuditLogRepository auditLogRepository,
            ObjectMapper objectMapper,
            Clock clock
    ) {
        this.auditLogRepository = auditLogRepository;
        this.objectMapper = objectMapper;
        this.clock = clock;
    }

    public void record(UUID actorUserId, String action, String entityType, UUID entityId, Map<String, Object> metadata) {
        String json = "{}";
        if (metadata != null && !metadata.isEmpty()) {
            try {
                json = objectMapper.writeValueAsString(metadata);
            } catch (JsonProcessingException ignored) {
                json = "{}";
            }
        }
        AuditLog entry = new AuditLog(
                UUID.randomUUID(),
                actorUserId,
                action,
                entityType,
                entityId,
                json,
                MDC.get(CorrelationIdFilter.MDC_KEY),
                clock.instant()
        );
        auditLogRepository.save(entry);
    }
}
