package com.fitus.config;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "fitus")
public record FitUsProperties(
        Jwt jwt,
        Auth auth,
        Cors cors,
        Mail mail
) {
    public record Jwt(
            String secret,
            String issuer,
            String audience,
            long accessExpirationSeconds,
            long refreshExpirationSeconds
    ) {}

    public record Auth(
            boolean requireEmailVerification,
            String refreshCookieName,
            boolean refreshCookieSecure,
            String refreshCookiePath,
            long verificationTokenExpirationSeconds,
            long passwordResetTokenExpirationSeconds,
            int rateLimitMaxAttempts,
            int rateLimitWindowSeconds
    ) {}

    public record Cors(List<String> allowedOrigins) {}

    public record Mail(String from, String frontendBaseUrl) {}
}
