package com.prashantrose.controller;

import com.prashantrose.config.AppProperties;
import com.prashantrose.dto.AuthDtos.*;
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
    public ResponseEntity<AuthStatusResponse> status(Authentication authentication) {
        boolean authenticated = authentication != null && authentication.isAuthenticated()
                && !"anonymousUser".equals(authentication.getPrincipal());
        return ResponseEntity.ok(authService.getStatus(authenticated));
    }

    @PostMapping("/request-otp")
    public ResponseEntity<OtpRequestResponse> requestOtp(
            @Valid @RequestBody RequestOtpRequest request,
            HttpServletRequest httpRequest) {
        String ip = extractClientIp(httpRequest);
        String ua = httpRequest.getHeader("User-Agent");
        return ResponseEntity.ok(authService.requestOtp(request.mobileNumber(), ip, ua));
    }

    @PostMapping("/verify-otp")
    public ResponseEntity<AuthSuccessResponse> verifyOtp(
            @Valid @RequestBody VerifyOtpRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        String ip = extractClientIp(httpRequest);
        String ua = httpRequest.getHeader("User-Agent");
        String jwt = authService.verifyOtpAndCreateJwt(request.mobileNumber(), request.otp(), ip, ua);

        ResponseCookie cookie = ResponseCookie.from(appProperties.getJwt().getCookieName(), jwt)
                .httpOnly(true)
                .secure(appProperties.getJwt().isCookieSecure())
                .path("/")
                .sameSite("Lax")
                .maxAge(Duration.ofMillis(appProperties.getJwt().getExpirationMs()))
                .build();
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

        ResponseCookie clearCookie = ResponseCookie.from(appProperties.getJwt().getCookieName(), "")
                .httpOnly(true)
                .secure(appProperties.getJwt().isCookieSecure())
                .path("/")
                .sameSite("Lax")
                .maxAge(0)
                .build();
        httpResponse.addHeader(HttpHeaders.SET_COOKIE, clearCookie.toString());

        return ResponseEntity.ok(Map.of("message", "You have been logged out securely."));
    }

    private String extractClientIp(HttpServletRequest request) {
        String xff = request.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            return xff.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}
