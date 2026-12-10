package com.prashantrose.service;

import com.prashantrose.config.AppProperties;
import com.prashantrose.dto.AuthDtos.AuthStatusResponse;
import com.prashantrose.entity.OwnerUser;
import com.prashantrose.entity.RevokedToken;
import com.prashantrose.exception.ApiException;
import com.prashantrose.repository.OwnerUserRepository;
import com.prashantrose.repository.RevokedTokenRepository;
import com.prashantrose.security.JwtService;
import io.jsonwebtoken.Claims;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class AuthService {

    private final AppProperties appProperties;
    private final OwnerUserRepository ownerUserRepository;
    private final RevokedTokenRepository revokedTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuditService auditService;

    private final ConcurrentHashMap<String, Deque<Instant>> ipLoginAttempts = new ConcurrentHashMap<>();

    public AuthService(
            AppProperties appProperties,
            OwnerUserRepository ownerUserRepository,
            RevokedTokenRepository revokedTokenRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            AuditService auditService) {
        this.appProperties = appProperties;
        this.ownerUserRepository = ownerUserRepository;
        this.revokedTokenRepository = revokedTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public AuthStatusResponse getStatus(boolean authenticated) {
        String configuredMobile = normalizeMobile(appProperties.getOwner().getMobileNumber());
        boolean passwordReady = isOwnerPasswordConfigured(configuredMobile);
        return new AuthStatusResponse(
                authenticated,
                appProperties.getOwner().getName(),
                maskMobile(configuredMobile),
                passwordReady
        );
    }

    @Transactional(noRollbackFor = ApiException.class)
    public String login(String rawMobile, String rawPassword, String ipAddress) {
        enforceIpRateLimit(ipAddress);

        String normalized = normalizeMobile(rawMobile);
        String ownerMobile = normalizeMobile(appProperties.getOwner().getMobileNumber());

        if (!ownerMobile.equals(normalized)) {
            auditService.record("LOGIN_REJECTED", "AUTH", maskMobile(normalized),
                    "Unauthorized login attempt with non-owner mobile " + maskMobile(normalized), ipAddress);
            throw new ApiException(HttpStatus.FORBIDDEN, "UNAUTHORIZED_MOBILE",
                    "Access denied. Only the registered owner mobile number is authorized to sign in.");
        }

        OwnerUser owner = ownerUserRepository.findByMobileNumber(ownerMobile).orElseGet(() -> {
            OwnerUser created = new OwnerUser();
            created.setOwnerName(appProperties.getOwner().getName());
            created.setMobileNumber(ownerMobile);
            String envPwd = appProperties.getOwner().getPassword();
            if (envPwd != null && !envPwd.isBlank()) {
                created.setPasswordHash(passwordEncoder.encode(envPwd));
            }
            return ownerUserRepository.save(created);
        });

        Instant now = Instant.now();
        if (owner.getLockedUntil() != null && owner.getLockedUntil().isAfter(now)) {
            long remainingSeconds = Duration.between(now, owner.getLockedUntil()).getSeconds();
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "ACCOUNT_LOCKED",
                    "Too many failed login attempts. Account is temporarily locked for "
                            + Math.max(1, (remainingSeconds + 59) / 60) + " minute(s).");
        }

        if (owner.getPasswordHash() == null || owner.getPasswordHash().isBlank()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "PASSWORD_NOT_CONFIGURED",
                    "Owner password is not configured on the server. Set OWNER_PASSWORD in environment variables.");
        }

        if (rawPassword == null || !passwordEncoder.matches(rawPassword, owner.getPasswordHash())) {
            int maxAttempts = appProperties.getAuth().getMaxFailedAttempts();
            int nextFailed = owner.getFailedLoginAttempts() + 1;

            if (nextFailed >= maxAttempts) {
                owner.setFailedLoginAttempts(0);
                owner.setLockedUntil(now.plus(Duration.ofMinutes(appProperties.getAuth().getLockoutMinutes())));
                ownerUserRepository.save(owner);
                auditService.record("OWNER_LOCKED", "AUTH", maskMobile(ownerMobile),
                        "Owner login temporarily locked after repeated invalid password attempts.", ipAddress);
                throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "ACCOUNT_LOCKED",
                        "Too many incorrect password attempts. Login is temporarily locked for "
                                + appProperties.getAuth().getLockoutMinutes() + " minutes.");
            }

            owner.setFailedLoginAttempts(nextFailed);
            ownerUserRepository.save(owner);
            auditService.record("LOGIN_FAILED", "AUTH", maskMobile(ownerMobile),
                    "Invalid password attempt (" + nextFailed + "/" + maxAttempts + ").", ipAddress);
            int remaining = maxAttempts - nextFailed;
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS",
                    "Invalid mobile number or password. " + remaining + " attempt(s) remaining.");
        }

        owner.setFailedLoginAttempts(0);
        owner.setLockedUntil(null);
        owner.setLastLoginAt(now);
        ownerUserRepository.save(owner);

        auditService.record("LOGIN_SUCCESS", "AUTH", maskMobile(ownerMobile),
                "Owner signed in successfully with mobile number and password.", ipAddress);

        return jwtService.generateOwnerToken(ownerMobile, owner.getOwnerName());
    }

    @Transactional
    public void logout(String token, String ipAddress) {
        if (token != null && !token.isBlank()) {
            try {
                Claims claims = jwtService.parseToken(token);
                String jti = claims.getId();
                if (jti != null && !revokedTokenRepository.existsById(jti)) {
                    revokedTokenRepository.save(new RevokedToken(jti, claims.getExpiration().toInstant()));
                }
                revokedTokenRepository.deleteByExpiresAtBefore(Instant.now());
            } catch (Exception ignored) {
                // Token already invalid or expired; still clear cookie cleanly
            }
        }
        auditService.record("LOGOUT", "AUTH", maskMobile(appProperties.getOwner().getMobileNumber()),
                "Owner logged out and session ended.", ipAddress);
    }

    private boolean isOwnerPasswordConfigured(String ownerMobile) {
        String envPwd = appProperties.getOwner().getPassword();
        if (envPwd != null && !envPwd.isBlank()) {
            return true;
        }
        return ownerUserRepository.findByMobileNumber(ownerMobile)
                .map(u -> u.getPasswordHash() != null && !u.getPasswordHash().isBlank())
                .orElse(false);
    }

    private void enforceIpRateLimit(String ipAddress) {
        String key = (ipAddress == null || ipAddress.isBlank()) ? "unknown" : ipAddress;
        Instant now = Instant.now();
        Instant windowStart = now.minus(Duration.ofMinutes(1));
        int limit = appProperties.getAuth().getMaxRequestsPerMinute();

        Deque<Instant> timestamps = ipLoginAttempts.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (timestamps) {
            while (!timestamps.isEmpty() && timestamps.peekFirst().isBefore(windowStart)) {
                timestamps.pollFirst();
            }
            if (timestamps.size() >= limit) {
                throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "RATE_LIMIT_EXCEEDED",
                        "Too many login attempts from this network. Please wait a minute and try again.");
            }
            timestamps.addLast(now);
        }
    }

    public static String normalizeMobile(String raw) {
        if (raw == null) return "";
        String digits = raw.replaceAll("[^0-9]", "");
        if (digits.length() == 10) {
            return "+91" + digits;
        }
        if (digits.length() == 11 && digits.startsWith("0")) {
            return "+91" + digits.substring(1);
        }
        if (digits.length() == 12 && digits.startsWith("91")) {
            return "+" + digits;
        }
        return raw.trim().replaceAll("\\s+", "");
    }

    public static String maskMobile(String mobile) {
        if (mobile == null || mobile.length() < 6) return "******";
        return mobile.substring(0, 3) + " *****" + mobile.substring(mobile.length() - 4);
    }
}
