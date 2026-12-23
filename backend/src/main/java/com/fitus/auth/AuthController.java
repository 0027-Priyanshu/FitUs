package com.fitus.auth;

import com.fitus.auth.AuthDtos.EmailRequest;
import com.fitus.auth.AuthDtos.LoginRequest;
import com.fitus.auth.AuthDtos.MessageResponse;
import com.fitus.auth.AuthDtos.RefreshRequest;
import com.fitus.auth.AuthDtos.RegisterRequest;
import com.fitus.auth.AuthDtos.ResetPasswordRequest;
import com.fitus.auth.AuthDtos.TokenResponse;
import com.fitus.auth.AuthDtos.VerifyEmailRequest;
import com.fitus.config.FitUsProperties;
import com.fitus.security.CsrfOriginGuard;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
@Tag(name = "Authentication", description = "Registration, verification, login, refresh rotation, logout, and password reset")
public class AuthController {

    private final AuthService authService;
    private final CsrfOriginGuard csrfOriginGuard;
    private final FitUsProperties properties;

    public AuthController(
            AuthService authService,
            CsrfOriginGuard csrfOriginGuard,
            FitUsProperties properties
    ) {
        this.authService = authService;
        this.csrfOriginGuard = csrfOriginGuard;
        this.properties = properties;
    }

    @PostMapping("/register")
    @Operation(summary = "Register a new account and send verification email")
    public ResponseEntity<MessageResponse> register(@Valid @RequestBody RegisterRequest request) {
        authService.register(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(new MessageResponse("Account created. Please verify your email address before signing in."));
    }

    @PostMapping("/verify-email")
    @Operation(summary = "Verify email address using single-use token")
    public ResponseEntity<MessageResponse> verifyEmail(@Valid @RequestBody VerifyEmailRequest request) {
        authService.verifyEmail(request.token());
        return ResponseEntity.ok(new MessageResponse("Email verified successfully. You can now sign in."));
    }

    @PostMapping("/resend-verification")
    @Operation(summary = "Resend email verification link (generic response)")
    public ResponseEntity<MessageResponse> resendVerification(@Valid @RequestBody EmailRequest request) {
        authService.resendVerification(request.email());
        return ResponseEntity.ok(new MessageResponse("If an unverified account matches that email, a verification link has been sent."));
    }

    @PostMapping("/login")
    @Operation(summary = "Sign in and issue short-lived JWT + rotating refresh session")
    public ResponseEntity<TokenResponse> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        boolean isMobile = csrfOriginGuard.isMobileClient(httpRequest);
        String deviceLabel = truncateDevice(httpRequest.getHeader(HttpHeaders.USER_AGENT));
        AuthService.SessionResult result = authService.login(request, deviceLabel, isMobile);
        if (!isMobile) {
            setRefreshCookie(httpResponse, result.rawRefreshToken(), properties.jwt().refreshExpirationSeconds());
        }
        return ResponseEntity.ok(result.response());
    }

    @PostMapping("/refresh")
    @Operation(summary = "Rotate refresh session and issue a new access token")
    public ResponseEntity<TokenResponse> refresh(
            @RequestBody(required = false) RefreshRequest body,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        csrfOriginGuard.validateCookieRequest(httpRequest);
        boolean isMobile = csrfOriginGuard.isMobileClient(httpRequest);
        String rawRefresh = isMobile && body != null ? body.refreshToken() : extractCookie(httpRequest);
        String deviceLabel = truncateDevice(httpRequest.getHeader(HttpHeaders.USER_AGENT));

        try {
            AuthService.SessionResult result = authService.refresh(rawRefresh, deviceLabel, isMobile);
            if (!isMobile) {
                setRefreshCookie(httpResponse, result.rawRefreshToken(), properties.jwt().refreshExpirationSeconds());
            }
            return ResponseEntity.ok(result.response());
        } catch (RuntimeException ex) {
            if (!isMobile) {
                clearRefreshCookie(httpResponse);
            }
            throw ex;
        }
    }

    @PostMapping("/logout")
    @Operation(summary = "Revoke active refresh session and clear cookie")
    public ResponseEntity<MessageResponse> logout(
            @RequestBody(required = false) RefreshRequest body,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        csrfOriginGuard.validateCookieRequest(httpRequest);
        boolean isMobile = csrfOriginGuard.isMobileClient(httpRequest);
        String rawRefresh = isMobile && body != null ? body.refreshToken() : extractCookie(httpRequest);
        authService.logout(rawRefresh);
        if (!isMobile) {
            clearRefreshCookie(httpResponse);
        }
        return ResponseEntity.ok(new MessageResponse("Signed out successfully."));
    }

    @PostMapping("/forgot-password")
    @Operation(summary = "Request a password reset email (generic response)")
    public ResponseEntity<MessageResponse> forgotPassword(@Valid @RequestBody EmailRequest request) {
        authService.requestPasswordReset(request.email());
        return ResponseEntity.ok(new MessageResponse("If an account matches that email, a reset link has been sent."));
    }

    @PostMapping("/reset-password")
    @Operation(summary = "Reset password using a single-use token and revoke active sessions")
    public ResponseEntity<MessageResponse> resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        authService.resetPassword(request);
        return ResponseEntity.ok(new MessageResponse("Password updated successfully. Please sign in with your new password."));
    }

    private void setRefreshCookie(HttpServletResponse response, String value, long maxAgeSeconds) {
        ResponseCookie cookie = ResponseCookie.from(properties.auth().refreshCookieName(), value)
                .httpOnly(true)
                .secure(properties.auth().refreshCookieSecure())
                .sameSite("Lax")
                .path(properties.auth().refreshCookiePath())
                .maxAge(maxAgeSeconds)
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }

    private void clearRefreshCookie(HttpServletResponse response) {
        setRefreshCookie(response, "", 0);
    }

    private String extractCookie(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) return null;
        String name = properties.auth().refreshCookieName();
        for (Cookie cookie : cookies) {
            if (name.equals(cookie.getName())) {
                return cookie.getValue();
            }
        }
        return null;
    }

    private String truncateDevice(String ua) {
        if (ua == null || ua.isBlank()) return "unknown";
        return ua.length() <= 120 ? ua : ua.substring(0, 120);
    }
}
