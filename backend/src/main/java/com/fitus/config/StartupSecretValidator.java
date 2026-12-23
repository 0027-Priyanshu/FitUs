package com.fitus.config;

import jakarta.annotation.PostConstruct;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

@Component
public class StartupSecretValidator {

    private final FitUsProperties properties;
    private final Environment environment;

    public StartupSecretValidator(FitUsProperties properties, Environment environment) {
        this.properties = properties;
        this.environment = environment;
    }

    @PostConstruct
    public void validate() {
        String secret = properties.jwt() != null ? properties.jwt().secret() : null;
        if (secret == null || secret.isBlank()
                || secret.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalStateException(
                    "JWT signing secret (fitus.jwt.secret / JWT_SECRET) must be configured and at least 32 bytes long.");
        }

        boolean isProd = Arrays.asList(environment.getActiveProfiles()).contains("prod");
        if (isProd) {
            if (secret.contains("local-development") || secret.contains("change_me")) {
                throw new IllegalStateException(
                        "Production profile refuses to start with a placeholder JWT_SECRET.");
            }
            if (!properties.auth().refreshCookieSecure()) {
                throw new IllegalStateException(
                        "Production profile requires REFRESH_COOKIE_SECURE=true.");
            }
            if (!properties.auth().requireEmailVerification()) {
                throw new IllegalStateException(
                        "Production profile requires AUTH_REQUIRE_EMAIL_VERIFICATION=true.");
            }
            String dbPassword = environment.getProperty("spring.datasource.password", "");
            if (dbPassword.isBlank()) {
                throw new IllegalStateException(
                        "Production profile requires DB_PASSWORD to be configured.");
            }
        }
    }
}
