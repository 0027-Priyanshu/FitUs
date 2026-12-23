package com.fitus.security;

import com.fitus.config.FitUsProperties;
import java.time.Clock;
import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.stereotype.Service;

/**
 * Lightweight bounded in-memory fixed-window rate limiter for single-instance deployment.
 * Replace with Redis-backed Bucket4j when scaling horizontally across multiple backend nodes.
 */
@Service
public class RateLimitService {

    private static final int MAX_TRACKED_KEYS = 10_000;

    private final FitUsProperties properties;
    private final Clock clock;
    private final ConcurrentHashMap<String, WindowBucket> buckets = new ConcurrentHashMap<>();

    public RateLimitService(FitUsProperties properties, Clock clock) {
        this.properties = properties;
        this.clock = clock;
    }

    public boolean tryConsume(String key) {
        int maxAttempts = Math.max(1, properties.auth().rateLimitMaxAttempts());
        long windowSeconds = Math.max(1, properties.auth().rateLimitWindowSeconds());
        Instant now = clock.instant();

        if (buckets.size() > MAX_TRACKED_KEYS) {
            buckets.entrySet().removeIf(e -> e.getValue().expiresAt.isBefore(now));
        }

        WindowBucket bucket = buckets.compute(key, (k, existing) -> {
            if (existing == null || !existing.expiresAt.isAfter(now)) {
                return new WindowBucket(now.plusSeconds(windowSeconds), new AtomicInteger(0));
            }
            return existing;
        });

        return bucket.count.incrementAndGet() <= maxAttempts;
    }

    private record WindowBucket(Instant expiresAt, AtomicInteger count) {}
}
