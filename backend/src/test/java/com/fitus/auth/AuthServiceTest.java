package com.fitus.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fitus.common.ApiException;
import com.fitus.common.AuditLogService;
import com.fitus.config.FitUsProperties;
import com.fitus.notification.EmailService;
import com.fitus.profile.UserProfile;
import com.fitus.profile.UserProfileRepository;
import com.fitus.security.JwtService;
import com.fitus.security.TokenHashUtil;
import com.fitus.user.User;
import com.fitus.user.UserRepository;
import com.fitus.user.UserXp;
import com.fitus.user.UserXpRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;

class AuthServiceTest {

    private static final Instant NOW = Instant.parse("2026-12-23T12:00:00Z");

    private UserRepository userRepository;
    private UserProfileRepository profileRepository;
    private UserXpRepository userXpRepository;
    private RefreshTokenRepository refreshTokenRepository;
    private EmailVerificationTokenRepository verificationTokenRepository;
    private PasswordResetTokenRepository resetTokenRepository;
    private PasswordEncoder passwordEncoder;
    private JwtService jwtService;
    private EmailService emailService;
    private AuditLogService auditLogService;
    private AuthService authService;

    @BeforeEach
    void setUp() {
        userRepository = mock(UserRepository.class);
        profileRepository = mock(UserProfileRepository.class);
        userXpRepository = mock(UserXpRepository.class);
        refreshTokenRepository = mock(RefreshTokenRepository.class);
        verificationTokenRepository = mock(EmailVerificationTokenRepository.class);
        resetTokenRepository = mock(PasswordResetTokenRepository.class);
        passwordEncoder = mock(PasswordEncoder.class);
        jwtService = mock(JwtService.class);
        emailService = mock(EmailService.class);
        auditLogService = mock(AuditLogService.class);

        FitUsProperties props = new FitUsProperties(
                new FitUsProperties.Jwt("test-secret-key-with-at-least-32-bytes-length", "fitus-api", "fitus-clients", 900, 1209600),
                new FitUsProperties.Auth(true, "fitus_refresh", false, "/api/v1/auth", 86400, 1800, 20, 60),
                new FitUsProperties.Cors(List.of("http://localhost:5173")),
                new FitUsProperties.Mail("no-reply@fitus.local", "http://localhost:5173")
        );

        authService = new AuthService(
                userRepository,
                profileRepository,
                userXpRepository,
                refreshTokenRepository,
                verificationTokenRepository,
                resetTokenRepository,
                passwordEncoder,
                jwtService,
                emailService,
                auditLogService,
                props,
                Clock.fixed(NOW, ZoneOffset.UTC)
        );
    }

    @Test
    void register_createsUserProfileXpAndSendsVerificationEmail() {
        when(userRepository.existsByEmailIgnoreCase("aarav@example.com")).thenReturn(false);
        when(passwordEncoder.encode("StrongPass123")).thenReturn("$argon2id$hash");

        authService.register(new AuthDtos.RegisterRequest("Aarav", "Aarav@Example.com", "StrongPass123"));

        verify(userRepository).save(any(User.class));
        verify(profileRepository).save(any(UserProfile.class));
        verify(userXpRepository).save(any(UserXp.class));
        verify(verificationTokenRepository).save(any(EmailVerificationToken.class));
        verify(emailService).sendVerificationEmail(eq("aarav@example.com"), eq("Aarav"), anyString());
        verify(auditLogService).record(any(UUID.class), eq("USER_REGISTERED"), eq("users"), any(UUID.class), any());
    }

    @Test
    void register_rejectsDuplicateEmail() {
        when(userRepository.existsByEmailIgnoreCase("dup@example.com")).thenReturn(true);

        assertThatThrownBy(() ->
                authService.register(new AuthDtos.RegisterRequest("Dup", "dup@example.com", "StrongPass123")))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.CONFLICT);

        verify(userRepository, never()).save(any());
    }

    @Test
    void verifyEmail_marksUserVerifiedAndConsumesToken() {
        UUID userId = UUID.randomUUID();
        String raw = "raw-verification-token";
        EmailVerificationToken token = new EmailVerificationToken(
                UUID.randomUUID(), userId, TokenHashUtil.sha256Hex(raw), NOW.plusSeconds(3600), NOW);
        User user = new User(userId, "user@example.com", "hash", NOW);

        when(verificationTokenRepository.findByTokenHash(TokenHashUtil.sha256Hex(raw))).thenReturn(Optional.of(token));
        when(userRepository.findById(userId)).thenReturn(Optional.of(user));

        authService.verifyEmail(raw);

        assertThat(token.isConsumed()).isTrue();
        assertThat(user.isEmailVerified()).isTrue();
        verify(userRepository).save(user);
    }

    @Test
    void verifyEmail_rejectsExpiredToken() {
        String raw = "expired-token";
        EmailVerificationToken token = new EmailVerificationToken(
                UUID.randomUUID(), UUID.randomUUID(), TokenHashUtil.sha256Hex(raw), NOW.minusSeconds(10), NOW.minusSeconds(100));
        when(verificationTokenRepository.findByTokenHash(TokenHashUtil.sha256Hex(raw))).thenReturn(Optional.of(token));

        assertThatThrownBy(() -> authService.verifyEmail(raw))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void login_rejectsUnverifiedAccount() {
        User user = new User(UUID.randomUUID(), "u@example.com", "hash", NOW);
        when(userRepository.findByEmailIgnoreCase("u@example.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("StrongPass123", "hash")).thenReturn(true);

        assertThatThrownBy(() ->
                authService.login(new AuthDtos.LoginRequest("u@example.com", "StrongPass123"), "agent", false))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    void refresh_rotatesValidTokenAndIssuesAccessToken() {
        UUID userId = UUID.randomUUID();
        UUID familyId = UUID.randomUUID();
        String raw = "valid-refresh-token";
        RefreshToken existing = new RefreshToken(
                UUID.randomUUID(), userId, TokenHashUtil.sha256Hex(raw), familyId, "web", NOW.plusSeconds(3600), NOW);
        User user = new User(userId, "u@example.com", "hash", NOW);
        user.markEmailVerified(NOW);

        when(refreshTokenRepository.findByTokenHash(TokenHashUtil.sha256Hex(raw))).thenReturn(Optional.of(existing));
        when(userRepository.findById(userId)).thenReturn(Optional.of(user));
        when(jwtService.issueAccessToken(userId, "USER"))
                .thenReturn(new JwtService.IssuedAccessToken("jwt-token", NOW.plusSeconds(900), 900));

        AuthService.SessionResult result = authService.refresh(raw, "web", false);

        assertThat(existing.isRevoked()).isTrue();
        assertThat(result.response().accessToken()).isEqualTo("jwt-token");
        assertThat(result.response().refreshToken()).isNull();
        assertThat(result.rawRefreshToken()).isNotBlank().isNotEqualTo(raw);
    }

    @Test
    void refresh_detectsReuseAndRevokesEntireFamily() {
        UUID userId = UUID.randomUUID();
        UUID familyId = UUID.randomUUID();
        String raw = "already-revoked-token";
        RefreshToken revoked = new RefreshToken(
                UUID.randomUUID(), userId, TokenHashUtil.sha256Hex(raw), familyId, "web", NOW.plusSeconds(3600), NOW);
        revoked.revoke(NOW.minusSeconds(60), UUID.randomUUID());

        when(refreshTokenRepository.findByTokenHash(TokenHashUtil.sha256Hex(raw))).thenReturn(Optional.of(revoked));

        assertThatThrownBy(() -> authService.refresh(raw, "web", false))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.UNAUTHORIZED);

        verify(refreshTokenRepository).revokeFamily(familyId, NOW);
        verify(auditLogService).record(eq(userId), eq("SESSION_REUSE_DETECTED"), eq("refresh_tokens"), eq(revoked.getId()), any());
    }

    @Test
    void resetPassword_updatesHashConsumesTokenAndRevokesAllSessions() {
        UUID userId = UUID.randomUUID();
        String raw = "reset-token";
        PasswordResetToken resetToken = new PasswordResetToken(
                UUID.randomUUID(), userId, TokenHashUtil.sha256Hex(raw), NOW.plusSeconds(1800), NOW);
        User user = new User(userId, "u@example.com", "old-hash", NOW);

        when(resetTokenRepository.findByTokenHash(TokenHashUtil.sha256Hex(raw))).thenReturn(Optional.of(resetToken));
        when(userRepository.findById(userId)).thenReturn(Optional.of(user));
        when(passwordEncoder.encode("NewStrongPass1")).thenReturn("new-hash");

        authService.resetPassword(new AuthDtos.ResetPasswordRequest(raw, "NewStrongPass1"));

        assertThat(user.getPasswordHash()).isEqualTo("new-hash");
        assertThat(resetToken.isConsumed()).isTrue();
        verify(refreshTokenRepository).revokeAllForUser(userId, NOW);
        verify(auditLogService).record(eq(userId), eq("PASSWORD_CHANGED"), eq("users"), eq(userId), any());
    }

    @Test
    void login_rejectsInvalidPassword() {
        User user = new User(UUID.randomUUID(), "u@example.com", "hash", NOW);
        user.markEmailVerified(NOW);
        when(userRepository.findByEmailIgnoreCase("u@example.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("WrongPass123", "hash")).thenReturn(false);

        assertThatThrownBy(() ->
                authService.login(new AuthDtos.LoginRequest("u@example.com", "WrongPass123"), "web", false))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.UNAUTHORIZED);

        verify(auditLogService).record(eq(user.getId()), eq("LOGIN_FAILED"), eq("users"), eq(user.getId()), any());
    }

    @Test
    void refresh_rejectsExpiredToken() {
        String raw = "expired-refresh-token";
        RefreshToken expired = new RefreshToken(
                UUID.randomUUID(), UUID.randomUUID(), TokenHashUtil.sha256Hex(raw),
                UUID.randomUUID(), "web", NOW.minusSeconds(10), NOW.minusSeconds(100));
        when(refreshTokenRepository.findByTokenHash(TokenHashUtil.sha256Hex(raw))).thenReturn(Optional.of(expired));

        assertThatThrownBy(() -> authService.refresh(raw, "web", false))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.UNAUTHORIZED);

        assertThat(expired.isRevoked()).isTrue();
    }

    @Test
    void logout_revokesTokenFamily() {
        UUID userId = UUID.randomUUID();
        UUID familyId = UUID.randomUUID();
        String raw = "logout-refresh-token";
        RefreshToken token = new RefreshToken(
                UUID.randomUUID(), userId, TokenHashUtil.sha256Hex(raw), familyId, "web", NOW.plusSeconds(3600), NOW);
        when(refreshTokenRepository.findByTokenHash(TokenHashUtil.sha256Hex(raw))).thenReturn(Optional.of(token));

        authService.logout(raw);

        verify(refreshTokenRepository).revokeFamily(familyId, NOW);
        verify(auditLogService).record(eq(userId), eq("LOGOUT"), eq("refresh_tokens"), eq(token.getId()), any());
    }

    @Test
    void requestPasswordReset_unknownEmailReturnsSilentlyWithoutSendingMail() {
        when(userRepository.findByEmailIgnoreCase("missing@example.com")).thenReturn(Optional.empty());

        authService.requestPasswordReset("missing@example.com");

        verify(resetTokenRepository, never()).save(any());
        verify(emailService, never()).sendPasswordResetEmail(anyString(), anyString());
    }
}
