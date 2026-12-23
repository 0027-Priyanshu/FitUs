package com.fitus.security;

import static org.assertj.core.api.Assertions.assertThat;

import com.fitus.config.FitUsProperties;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;

class SecurityUtilsTest {

    @Test
    void tokenHashUtil_generatesUniqueOpaqueTokensAndDeterministicSha256Hex() {
        String a = TokenHashUtil.generateOpaqueToken();
        String b = TokenHashUtil.generateOpaqueToken();

        assertThat(a).isNotEqualTo(b);
        assertThat(TokenHashUtil.sha256Hex(a))
                .hasSize(64)
                .isEqualTo(TokenHashUtil.sha256Hex(a));
    }

    @Test
    void jwtService_issuesSignedTokenWithoutPiiClaims() {
        String secret = "unit-test-secret-key-at-least-32-bytes-long!!";
        FitUsProperties props = new FitUsProperties(
                new FitUsProperties.Jwt(secret, "https://api.fitus.app", "fitus-clients", 900, 1209600),
                new FitUsProperties.Auth(true, "fitus_refresh", false, "/api/v1/auth", 86400, 1800, 2, 60),
                new FitUsProperties.Cors(List.of("http://localhost:5173")),
                new FitUsProperties.Mail("no-reply@fitus.local", "http://localhost:5173")
        );
        JwtService jwtService = new JwtService(props, Clock.systemUTC());

        UUID userId = UUID.randomUUID();
        JwtService.IssuedAccessToken issued = jwtService.issueAccessToken(userId, "USER");

        SecretKey key = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();
        Jwt decoded = decoder.decode(issued.token());

        assertThat(decoded.getSubject()).isEqualTo(userId.toString());
        assertThat(decoded.getClaimAsString("role")).isEqualTo("USER");
        assertThat(decoded.getIssuer().toString()).isEqualTo("https://api.fitus.app");
        assertThat(decoded.getAudience()).containsExactly("fitus-clients");
        assertThat(decoded.getClaims()).doesNotContainKey("email");
    }

    @Test
    void rateLimitService_blocksAfterMaxAttemptsWithinWindow() {
        FitUsProperties props = new FitUsProperties(
                new FitUsProperties.Jwt("unit-test-secret-key-at-least-32-bytes-long!!", "fitus-api", "fitus-clients", 900, 1209600),
                new FitUsProperties.Auth(true, "fitus_refresh", false, "/api/v1/auth", 86400, 1800, 2, 60),
                new FitUsProperties.Cors(List.of("http://localhost:5173")),
                new FitUsProperties.Mail("no-reply@fitus.local", "http://localhost:5173")
        );
        RateLimitService limiter = new RateLimitService(props, Clock.fixed(Instant.parse("2026-12-23T12:00:00Z"), ZoneOffset.UTC));

        assertThat(limiter.tryConsume("ip:/login")).isTrue();
        assertThat(limiter.tryConsume("ip:/login")).isTrue();
        assertThat(limiter.tryConsume("ip:/login")).isFalse();
    }
}
