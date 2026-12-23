package com.fitus.security;

import com.fitus.common.ApiException;
import com.fitus.config.FitUsProperties;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * Protects cookie-authenticated auth endpoints (/refresh, /logout) from cross-site request forgery
 * by enforcing an allowlisted Origin (when present) and a custom non-simple header for web browsers.
 */
@Component
public class CsrfOriginGuard {

    private final FitUsProperties properties;

    public CsrfOriginGuard(FitUsProperties properties) {
        this.properties = properties;
    }

    public boolean isMobileClient(HttpServletRequest request) {
        return "mobile".equalsIgnoreCase(request.getHeader("X-Client-Type"));
    }

    public void validateCookieRequest(HttpServletRequest request) {
        if (isMobileClient(request)) {
            return;
        }

        String requestedWith = request.getHeader("X-Requested-With");
        if (requestedWith == null || requestedWith.isBlank()) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "CSRF Check Failed",
                    "Missing required request header.",
                    "csrf-validation-failed"
            );
        }

        String origin = request.getHeader("Origin");
        if (origin != null && !origin.isBlank()) {
            List<String> allowed = properties.cors().allowedOrigins();
            if (allowed == null || allowed.stream().noneMatch(origin::equalsIgnoreCase)) {
                throw new ApiException(
                        HttpStatus.FORBIDDEN,
                        "CSRF Check Failed",
                        "Request origin is not permitted.",
                        "csrf-origin-rejected"
                );
            }
        }
    }
}
