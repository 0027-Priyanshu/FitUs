package com.fitus.profile;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;

public record CreateWeightEntryRequest(
        @NotNull(message = "Weight value is required")
        @DecimalMin(value = "25.00", message = "Weight must be at least 25 (kg) or equivalent in lb")
        @DecimalMax(value = "662.00", message = "Weight must be at most 300 kg (662 lb)")
        BigDecimal weight,

        @Pattern(regexp = "KG|LB", message = "Unit must be KG or LB")
        String unit,

        @DecimalMin(value = "2.0", message = "Body fat percentage must be at least 2.0")
        @DecimalMax(value = "70.0", message = "Body fat percentage must be at most 70.0")
        BigDecimal bodyFatPct,

        @NotNull(message = "Recorded date is required")
        @PastOrPresent(message = "Recorded date cannot be in the future")
        LocalDate recordedDate,

        @Pattern(regexp = "MANUAL|DEVICE", message = "Source must be MANUAL or DEVICE")
        String source,

        @Size(max = 255, message = "Notes must be at most 255 characters")
        String notes
) {}
