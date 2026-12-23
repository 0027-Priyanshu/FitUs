package com.fitus.auth;

import com.fitus.auth.AuthDtos.AuthUserSummary;
import com.fitus.auth.AuthDtos.TokenResponse;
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
import com.fitus.user.UserStatus;
import com.fitus.user.UserXp;
import com.fitus.user.UserXpRepository;
import java.time.Clock;
import java.time.Instant;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final UserProfileRepository profileRepository;
    private final UserXpRepository userXpRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final EmailVerificationTokenRepository verificationTokenRepository;
    private final PasswordResetTokenRepository resetTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final EmailService emailService;
    private final AuditLogService auditLogService;
    private final FitUsProperties properties;
    private final Clock clock;

    public AuthService(
            UserRepository userRepository,
            UserProfileRepository profileRepository,
            UserXpRepository userXpRepository,
            RefreshTokenRepository refreshTokenRepository,
            EmailVerificationTokenRepository verificationTokenRepository,
            PasswordResetTokenRepository resetTokenRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            EmailService emailService,
            AuditLogService auditLogService,
            FitUsProperties properties,
            Clock clock
    ) {
        this.userRepository = userRepository;
        this.profileRepository = profileRepository;
        this.userXpRepository = userXpRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.verificationTokenRepository = verificationTokenRepository;
        this.resetTokenRepository = resetTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.emailService = emailService;
        this.auditLogService = auditLogService;
        this.properties = properties;
        this.clock = clock;
    }

    @Transactional
    public void register(AuthDtos.RegisterRequest request) {
        String email = normalizeEmail(request.email());
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "Registration Failed",
                    "An account with this email already exists.",
                    "email-already-exists"
            );
        }

        Instant now = clock.instant();
        UUID userId = UUID.randomUUID();
        String hash = passwordEncoder.encode(request.password());

        User user = new User(userId, email, hash, now);
        userRepository.save(user);
        profileRepository.save(new UserProfile(userId, request.displayName().trim(), now));
        userXpRepository.save(new UserXp(userId, now));

        String rawToken = createVerificationToken(userId, now);
        String link = properties.mail().frontendBaseUrl() + "/verify-email?token=" + rawToken;
        emailService.sendVerificationEmail(email, request.displayName().trim(), link);

        auditLogService.record(userId, "USER_REGISTERED", "users", userId, Map.of());
    }

    @Transactional
    public void verifyEmail(String rawToken) {
        Instant now = clock.instant();
        String hash = TokenHashUtil.sha256Hex(rawToken);
        EmailVerificationToken token = verificationTokenRepository.findByTokenHash(hash)
                .orElseThrow(() -> invalidVerificationException());

        if (token.isConsumed() || token.isExpired(now)) {
            throw invalidVerificationException();
        }

        User user = userRepository.findById(token.getUserId())
                .orElseThrow(() -> invalidVerificationException());

        token.consume(now);
        user.markEmailVerified(now);
        verificationTokenRepository.save(token);
        userRepository.save(user);
        auditLogService.record(user.getId(), "EMAIL_VERIFIED", "users", user.getId(), Map.of());
    }

    @Transactional
    public void resendVerification(String rawEmail) {
        String email = normalizeEmail(rawEmail);
        userRepository.findByEmailIgnoreCase(email).ifPresent(user -> {
            if (!user.isEmailVerified() && user.getStatus() == UserStatus.PENDING_VERIFICATION) {
                Instant now = clock.instant();
                verificationTokenRepository.invalidateOpenTokensForUser(user.getId(), now);
                String rawToken = createVerificationToken(user.getId(), now);
                String displayName = profileRepository.findById(user.getId())
                        .map(UserProfile::getDisplayName)
                        .orElse("Athlete");
                String link = properties.mail().frontendBaseUrl() + "/verify-email?token=" + rawToken;
                emailService.sendVerificationEmail(email, displayName, link);
            }
        });
    }

    @Transactional
    public SessionResult login(AuthDtos.LoginRequest request, String deviceLabel, boolean includeRefreshInBody) {
        String email = normalizeEmail(request.email());
        Instant now = clock.instant();

        User user = userRepository.findByEmailIgnoreCase(email).orElse(null);
        if (user == null || user.getDeletedAt() != null
                || !passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            auditLogService.record(user != null ? user.getId() : null, "LOGIN_FAILED", "users",
                    user != null ? user.getId() : null, Map.of());
            throw new ApiException(
                    HttpStatus.UNAUTHORIZED,
                    "Invalid Credentials",
                    "Email or password is incorrect.",
                    "invalid-credentials"
            );
        }

        if (user.getStatus() == UserStatus.SUSPENDED || user.getStatus() == UserStatus.DELETED) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "Account Unavailable",
                    "This account is not permitted to sign in.",
                    "account-unavailable"
            );
        }

        if (properties.auth().requireEmailVerification() && !user.isEmailVerified()) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "Email Not Verified",
                    "Please verify your email address before signing in.",
                    "email-not-verified"
            );
        }

        UUID familyId = UUID.randomUUID();
        String rawRefresh = createRefreshToken(user.getId(), familyId, deviceLabel, now);
        TokenResponse response = buildTokenResponse(user, includeRefreshInBody ? rawRefresh : null);
        auditLogService.record(user.getId(), "LOGIN_SUCCESS", "users", user.getId(), Map.of());
        return new SessionResult(response, rawRefresh);
    }

    @Transactional(noRollbackFor = ApiException.class)
    public SessionResult refresh(String rawRefreshToken, String deviceLabel, boolean includeRefreshInBody) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            throw invalidSessionException();
        }
        Instant now = clock.instant();
        String hash = TokenHashUtil.sha256Hex(rawRefreshToken);
        RefreshToken existing = refreshTokenRepository.findByTokenHash(hash)
                .orElseThrow(() -> invalidSessionException());

        if (existing.isRevoked()) {
            refreshTokenRepository.revokeFamily(existing.getFamilyId(), now);
            auditLogService.record(existing.getUserId(), "SESSION_REUSE_DETECTED", "refresh_tokens",
                    existing.getId(), Map.of("familyId", existing.getFamilyId().toString()));
            throw invalidSessionException();
        }

        if (existing.isExpired(now)) {
            existing.revoke(now, null);
            refreshTokenRepository.save(existing);
            throw invalidSessionException();
        }

        User user = userRepository.findById(existing.getUserId())
                .orElseThrow(() -> invalidSessionException());
        if (user.getStatus() != UserStatus.ACTIVE && user.getStatus() != UserStatus.PENDING_VERIFICATION) {
            refreshTokenRepository.revokeFamily(existing.getFamilyId(), now);
            throw invalidSessionException();
        }

        UUID newTokenId = UUID.randomUUID();
        String newRawRefresh = TokenHashUtil.generateOpaqueToken();
        String newHash = TokenHashUtil.sha256Hex(newRawRefresh);
        RefreshToken replacement = new RefreshToken(
                newTokenId,
                user.getId(),
                newHash,
                existing.getFamilyId(),
                deviceLabel,
                now.plusSeconds(properties.jwt().refreshExpirationSeconds()),
                now
        );
        existing.revoke(now, newTokenId);
        refreshTokenRepository.save(replacement);
        refreshTokenRepository.save(existing);

        TokenResponse response = buildTokenResponse(user, includeRefreshInBody ? newRawRefresh : null);
        return new SessionResult(response, newRawRefresh);
    }

    @Transactional
    public void logout(String rawRefreshToken) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            return;
        }
        Instant now = clock.instant();
        String hash = TokenHashUtil.sha256Hex(rawRefreshToken);
        refreshTokenRepository.findByTokenHash(hash).ifPresent(token -> {
            refreshTokenRepository.revokeFamily(token.getFamilyId(), now);
            auditLogService.record(token.getUserId(), "LOGOUT", "refresh_tokens", token.getId(), Map.of());
        });
    }

    @Transactional
    public void requestPasswordReset(String rawEmail) {
        String email = normalizeEmail(rawEmail);
        userRepository.findByEmailIgnoreCase(email).ifPresent(user -> {
            if (user.getDeletedAt() == null && user.getStatus() != UserStatus.SUSPENDED) {
                Instant now = clock.instant();
                resetTokenRepository.invalidateOpenTokensForUser(user.getId(), now);
                String rawToken = TokenHashUtil.generateOpaqueToken();
                PasswordResetToken resetToken = new PasswordResetToken(
                        UUID.randomUUID(),
                        user.getId(),
                        TokenHashUtil.sha256Hex(rawToken),
                        now.plusSeconds(properties.auth().passwordResetTokenExpirationSeconds()),
                        now
                );
                resetTokenRepository.save(resetToken);
                String link = properties.mail().frontendBaseUrl() + "/reset-password?token=" + rawToken;
                emailService.sendPasswordResetEmail(email, link);
            }
        });
    }

    @Transactional
    public void resetPassword(AuthDtos.ResetPasswordRequest request) {
        Instant now = clock.instant();
        String hash = TokenHashUtil.sha256Hex(request.token());
        PasswordResetToken resetToken = resetTokenRepository.findByTokenHash(hash)
                .orElseThrow(() -> invalidResetException());

        if (resetToken.isConsumed() || resetToken.isExpired(now)) {
            throw invalidResetException();
        }

        User user = userRepository.findById(resetToken.getUserId())
                .orElseThrow(() -> invalidResetException());

        user.changePasswordHash(passwordEncoder.encode(request.newPassword()), now);
        resetToken.consume(now);
        resetTokenRepository.save(resetToken);
        userRepository.save(user);
        refreshTokenRepository.revokeAllForUser(user.getId(), now);
        auditLogService.record(user.getId(), "PASSWORD_CHANGED", "users", user.getId(), Map.of("via", "reset"));
    }

    private String createVerificationToken(UUID userId, Instant now) {
        String rawToken = TokenHashUtil.generateOpaqueToken();
        EmailVerificationToken token = new EmailVerificationToken(
                UUID.randomUUID(),
                userId,
                TokenHashUtil.sha256Hex(rawToken),
                now.plusSeconds(properties.auth().verificationTokenExpirationSeconds()),
                now
        );
        verificationTokenRepository.save(token);
        return rawToken;
    }

    private String createRefreshToken(UUID userId, UUID familyId, String deviceLabel, Instant now) {
        String raw = TokenHashUtil.generateOpaqueToken();
        RefreshToken token = new RefreshToken(
                UUID.randomUUID(),
                userId,
                TokenHashUtil.sha256Hex(raw),
                familyId,
                deviceLabel,
                now.plusSeconds(properties.jwt().refreshExpirationSeconds()),
                now
        );
        refreshTokenRepository.save(token);
        return raw;
    }

    private TokenResponse buildTokenResponse(User user, String bodyRefreshToken) {
        JwtService.IssuedAccessToken access = jwtService.issueAccessToken(user.getId(), user.getRole().name());
        UserProfile profile = profileRepository.findById(user.getId()).orElse(null);
        AuthUserSummary summary = new AuthUserSummary(
                user.getId(),
                user.getEmail(),
                user.getRole().name(),
                user.isEmailVerified(),
                profile != null ? profile.getDisplayName() : null,
                profile != null && profile.getOnboardingCompletedAt() != null
        );
        return new TokenResponse(
                access.token(),
                access.expiresAt(),
                access.expiresInSeconds(),
                "Bearer",
                bodyRefreshToken,
                summary
        );
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private ApiException invalidVerificationException() {
        return new ApiException(
                HttpStatus.BAD_REQUEST,
                "Invalid Token",
                "Verification link is invalid or has expired.",
                "invalid-verification-token"
        );
    }

    private ApiException invalidResetException() {
        return new ApiException(
                HttpStatus.BAD_REQUEST,
                "Invalid Token",
                "Reset link is invalid or has expired.",
                "invalid-reset-token"
        );
    }

    private ApiException invalidSessionException() {
        return new ApiException(
                HttpStatus.UNAUTHORIZED,
                "Session Expired",
                "Please sign in again to continue.",
                "invalid-refresh-token"
        );
    }

    public record SessionResult(TokenResponse response, String rawRefreshToken) {}
}
