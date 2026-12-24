package com.fitus.analytics;

import com.fitus.common.ApiException;
import java.time.Clock;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Locale;
import java.util.Set;
import org.springframework.http.HttpStatus;

/**
 * Validated analytics date-range and user timezone resolver.
 */
public final class DateRangeResolver {

    public static final Set<String> VALID_PERIODS = Set.of("7D", "30D", "90D", "1Y", "ALL");

    private DateRangeResolver() {}

    public record ResolvedRange(
            String period,
            LocalDate from,
            LocalDate to,
            LocalDate today,
            ZoneId zoneId
    ) {}

    public static ZoneId resolveZone(String timezoneId) {
        if (timezoneId == null || timezoneId.isBlank()) {
            return ZoneId.of("UTC");
        }
        try {
            return ZoneId.of(timezoneId.trim());
        } catch (DateTimeException ex) {
            return ZoneId.of("UTC");
        }
    }

    public static ResolvedRange resolve(
            String periodParam,
            LocalDate fromParam,
            LocalDate toParam,
            String timezoneId,
            Clock clock
    ) {
        ZoneId zone = resolveZone(timezoneId);
        LocalDate today = LocalDate.now(clock.withZone(zone));

        // Explicit date range overrides named period
        if (fromParam != null || toParam != null) {
            LocalDate from = fromParam != null ? fromParam : LocalDate.of(2000, 1, 1);
            LocalDate to = toParam != null ? toParam : today;
            if (from.isAfter(to)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid Date Range",
                        "Start date cannot be after end date.", "invalid-date-range");
            }
            return new ResolvedRange("CUSTOM", from, to, today, zone);
        }

        String normalized = (periodParam == null || periodParam.isBlank())
                ? "30D"
                : periodParam.trim().toUpperCase(Locale.ROOT);
        if (!VALID_PERIODS.contains(normalized)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid Period",
                    "Period must be one of: 7D, 30D, 90D, 1Y, ALL.", "invalid-period");
        }

        LocalDate from = switch (normalized) {
            case "7D" -> today.minusDays(6);
            case "30D" -> today.minusDays(29);
            case "90D" -> today.minusDays(89);
            case "1Y" -> today.minusDays(364);
            case "ALL" -> null;
            default -> today.minusDays(29);
        };
        return new ResolvedRange(normalized, from, today, today, zone);
    }
}
