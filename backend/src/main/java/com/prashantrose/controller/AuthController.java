package com.prashantrose.controller;

import com.prashantrose.config.AppProperties;
import com.prashantrose.dto.AuthDtos.AuthStatusResponse;
import com.prashantrose.dto.AuthDtos.AuthSuccessResponse;
import com.prashantrose.dto.AuthDtos.LoginRequest;
import com.prashantrose.security.JwtAuthenticationFilter;
import com.prashantrose.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final AppProperties appProperties;
    private final JwtAuthenticationFilter jwtAuthenticationFilter;

    public AuthController(
            AuthService authService,
            AppProperties appProperties,
            JwtAuthenticationFilter jwtAuthenticationFilter) {
        this.authService = authService;
        this.appProperties = appProperties;
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
    }

    @GetMapping("/status")
    public ResponseEntity<AuthStatusResponse> status(
            Authentication authentication,
            HttpServletResponse httpResponse) {
        httpResponse.setHeader(HttpHeaders.CACHE_CONTROL, "no-store, no-cache, must-revalidate, max-age=0");
        httpResponse.setHeader(HttpHeaders.PRAGMA, "no-cache");
        boolean authenticated = authentication != null && authentication.isAuthenticated()
                && !"anonymousUser".equals(authentication.getPrincipal());
        return ResponseEntity.ok(authService.getStatus(authenticated));
    }

    @PostMapping("/login")
    public ResponseEntity<AuthSuccessResponse> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        String ip = extractClientIp(httpRequest);
        String jwt = authService.login(request.mobileNumber(), request.password(), ip);

        ResponseCookie cookie = buildAuthCookie(jwt, Duration.ofMillis(appProperties.getJwt().getExpirationMs()));
        httpResponse.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());

        return ResponseEntity.ok(new AuthSuccessResponse(
                "Login successful. Welcome to Prashant Rose Suppliers.",
                appProperties.getOwner().getName(),
                AuthService.maskMobile(AuthService.normalizeMobile(appProperties.getOwner().getMobileNumber()))
        ));
    }

    @PostMapping("/logout")
    public ResponseEntity<Map<String, String>> logout(
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        String token = jwtAuthenticationFilter.extractToken(httpRequest);
        authService.logout(token, extractClientIp(httpRequest));

        ResponseCookie clearCookie = buildAuthCookie("", Duration.ZERO);
        httpResponse.addHeader(HttpHeaders.SET_COOKIE, clearCookie.toString());

        return ResponseEntity.ok(Map.of("message", "You have been logged out securely."));
    }

    private ResponseCookie buildAuthCookie(String value, Duration maxAge) {
        boolean secure = appProperties.getJwt().isCookieSecure();
        String configuredSameSite = appProperties.getJwt().getCookieSameSite();
        // Default to Lax (first-party safe on iOS Safari ITP via Vercel same-origin /api proxy)
        String sameSite = (configuredSameSite != null && !configuredSameSite.isBlank())
                ? configuredSameSite.trim()
                : "Lax";

        return ResponseCookie.from(appProperties.getJwt().getCookieName(), value)
                .httpOnly(true)
                .secure(secure)
                .path("/")
                .sameSite(sameSite)
                .maxAge(maxAge)
                .build();
    }

    private String extractClientIp(HttpServletRequest request) {
        String xff = request.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            return xff.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}
