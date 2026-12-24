package com.fitus.common;

import java.util.List;

/**
 * Standard paginated REST response envelope used across FitUs endpoints.
 */
public record PageResponse<T>(
        List<T> items,
        int page,
        int size,
        long totalItems,
        int totalPages
) {}
