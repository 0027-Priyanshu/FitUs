package com.fitus.profile;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record WeightHistoryResponse(
        UUID id,
        BigDecimal weightKg,
        BigDecimal bodyFatPct,
        LocalDate recordedDate,
        Instant recordedAt,
        String source,
        String notes
) {
    public static WeightHistoryResponse from(WeightHistory entry) {
        return new WeightHistoryResponse(
                entry.getId(),
                entry.getWeightKg(),
                entry.getBodyFatPct(),
                entry.getRecordedDate(),
                entry.getRecordedAt(),
                entry.getSource(),
                entry.getNotes()
        );
    }
}
