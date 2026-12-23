package com.fitus.auth;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.UUID;

public final class AuthDtos {

    private AuthDtos() {}

    public record RegisterRequest(
            @Schema(example = "Aarav Sharma")
            @NotBlank(message = "Display name is required")
            @Size(min = 2, max = 100, message = "Display name must be 2 to 100 characters")
            String displayName,

            @Schema(example = "aarav@example.com")
            @NotBlank(message = "Email is required")
            @Email(message = "Enter a valid email address")
            @Size(max = 254, message = "Email is too long")
            String email,

            @NotBlank(message = "Password is required")
            @Size(min = 10, max = 128, message = "Password must be 10 to 128 characters")
            @Pattern(regexp = ".*[A-Z].*", message = "Password must include an uppercase letter")
            @Pattern(regexp = ".*[0-9].*", message = "Password must include a number")
            String password
    ) {}

    public record LoginRequest(
            @NotBlank(message = "Email is required")
            @Email(message = "Enter a valid email address")
            String email,

            @NotBlank(message = "Password is required")
            @Size(max = 128)
            String password
    ) {}

    public record VerifyEmailRequest(
            @NotBlank(message = "Verification token is required")
            @Size(max = 256)
            String token
    ) {}

    public record EmailRequest(
            @NotBlank(message = "Email is required")
            @Email(message = "Enter a valid email address")
            String email
    ) {}

    public record ResetPasswordRequest(
            @NotBlank(message = "Reset token is required")
            @Size(max = 256)
            String token,

            @NotBlank(message = "New password is required")
            @Size(min = 10, max = 128, message = "Password must be 10 to 128 characters")
            @Pattern(regexp = ".*[A-Z].*", message = "Password must include an uppercase letter")
            @Pattern(regexp = ".*[0-9].*", message = "Password must include a number")
            String newPassword
    ) {}

    public record RefreshRequest(
            @Size(max = 256)
            String refreshToken
    ) {}

    public record MessageResponse(String message) {}

    public record AuthUserSummary(
            UUID id,
            String email,
            String role,
            boolean emailVerified,
            String displayName,
            boolean onboardingCompleted
    ) {}

    public record TokenResponse(
            String accessToken,
            Instant expiresAt,
            long expiresInSeconds,
            String tokenType,
            String refreshToken,
            AuthUserSummary user
    ) {}
}
