package com.prashantrose.service;

import com.prashantrose.config.AppProperties;
import com.prashantrose.dto.AuthDtos.*;
import com.prashantrose.entity.OtpVerificationLog;
import com.prashantrose.entity.OwnerUser;
import com.prashantrose.entity.RevokedToken;
import com.prashantrose.exception.ApiException;
import com.prashantrose.repository.OtpVerificationLogRepository;
import com.prashantrose.repository.OwnerUserRepository;
import com.prashantrose.repository.RevokedTokenRepository;
import com.prashantrose.security.JwtService;
import io.jsonwebtoken.Claims;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;

@Service
public class AuthService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final AppProperties appProperties;
    private final OwnerUserRepository ownerUserRepository;
    private final OtpVerificationLogRepository otpLogRepository;
    private final RevokedTokenRepository revokedTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final SmsGatewayService smsGatewayService;
    private final JwtService jwtService;
    private final AuditService auditService;

    public AuthService(
            AppProperties appProperties,
            OwnerUserRepository ownerUserRepository,
            OtpVerificationLogRepository otpLogRepository,
            RevokedTokenRepository revokedTokenRepository,
            PasswordEncoder passwordEncoder,
            SmsGatewayService smsGatewayService,
            JwtService jwtService,
            AuditService auditService) {
        this.appProperties = appProperties;
        this.ownerUserRepository = ownerUserRepository;
        this.otpLogRepository = otpLogRepository;
        this.revokedTokenRepository = revokedTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.smsGatewayService = smsGatewayService;
        this.jwtService = jwtService;
        this.auditService = auditService;
    }

    public AuthStatusResponse getStatus(boolean authenticated) {
        String configuredMobile = normalizeMobile(appProperties.getOwner().getMobileNumber());
        boolean smsReady = smsGatewayService.isConfigured();
        return new AuthStatusResponse(
                authenticated,
                appProperties.getOwner().getName(),
                maskMobile(configuredMobile),
                smsReady,
                smsGatewayService.getProviderName(),
                smsReady ? "READY" : "SETUP_PENDING"
        );
    }

    @Transactional(noRollbackFor = ApiException.class)
    public OtpRequestResponse requestOtp(String rawMobile, String ipAddress, String userAgent) {
        String normalized = normalizeMobile(rawMobile);
        String ownerMobile = normalizeMobile(appProperties.getOwner().getMobileNumber());

        if (!ownerMobile.equals(normalized)) {
            logOtpAttempt(normalized, null, "REJECTED_UNAUTHORIZED", null, ipAddress, userAgent,
                    "Mobile number does not match authorized owner.");
            auditService.record("OTP_REJECTED", "AUTH", maskMobile(normalized),
                    "Unauthorized OTP request attempted from mobile " + maskMobile(normalized), ipAddress);
            throw new ApiException(HttpStatus.FORBIDDEN, "UNAUTHORIZED_MOBILE",
                    "Access denied. Only the registered owner mobile number is authorized to log in.");
        }

        OwnerUser owner = ensureOwnerUser(ownerMobile);
        Instant now = Instant.now();

        if (owner.getLockedUntil() != null && owner.getLockedUntil().isAfter(now)) {
            long remainingSeconds = Duration.between(now, owner.getLockedUntil()).getSeconds();
            logOtpAttempt(ownerMobile, null, "BLOCKED_LOCKED", null, ipAddress, userAgent,
                    "Account temporarily locked due to failed OTP attempts.");
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "ACCOUNT_LOCKED",
                    "Too many failed OTP attempts. Login is temporarily locked for "
                            + Math.max(1, (remainingSeconds + 59) / 60) + " minute(s).");
        }

        if (!smsGatewayService.isConfigured()) {
            logOtpAttempt(ownerMobile, null, "SETUP_PENDING", smsGatewayService.getProviderName(),
                    ipAddress, userAgent, "SMS provider credentials not configured.");
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "SMS_PROVIDER_NOT_CONFIGURED",
                    "SMS gateway setup is pending. Configure MSG91 or Twilio credentials in backend environment variables to send OTP via SMS.");
        }

        // Check resend cooldown
        var lastSent = otpLogRepository.findTopByMobileNumberAndRequestStatusOrderByCreatedAtDesc(ownerMobile, "SENT");
        if (lastSent.isPresent()) {
            long elapsed = Duration.between(lastSent.get().getCreatedAt(), now).getSeconds();
            int cooldown = appProperties.getOtp().getResendCooldownSeconds();
            if (elapsed < cooldown) {
                long waitSeconds = cooldown - elapsed;
                throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "OTP_COOLDOWN",
                        "Please wait " + waitSeconds + " second(s) before requesting another OTP.");
            }
        }

        // Hourly rate limit
        long hourlyCount = otpLogRepository.countByMobileNumberAndRequestStatusAndCreatedAtAfter(
                ownerMobile, "SENT", now.minus(Duration.ofHours(1)));
        if (hourlyCount >= appProperties.getOtp().getMaxRequestsPerHour()) {
            logOtpAttempt(ownerMobile, null, "RATE_LIMITED", smsGatewayService.getProviderName(),
                    ipAddress, userAgent, "Hourly OTP request limit exceeded.");
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "OTP_RATE_LIMIT",
                    "Maximum OTP requests per hour exceeded. Please try again later.");
        }

        // Invalidate any previous unused OTPs
        otpLogRepository.findTopByMobileNumberAndUsedFalseAndRequestStatusOrderByCreatedAtDesc(ownerMobile, "SENT")
                .ifPresent(prev -> {
                    prev.setUsed(true);
                    prev.setFailureReason("Superseded by new OTP request.");
                    otpLogRepository.save(prev);
                });

        String otp = String.format("%06d", SECURE_RANDOM.nextInt(1_000_000));
        String otpHash = passwordEncoder.encode(otp);
        int expiryMinutes = appProperties.getOtp().getExpiryMinutes();

        // Dispatch via configured SMS provider (never logs/prints OTP)
        smsGatewayService.sendOtp(ownerMobile, otp, expiryMinutes);

        OtpVerificationLog entry = new OtpVerificationLog();
        entry.setMobileNumber(ownerMobile);
        entry.setOtpHash(otpHash);
        entry.setRequestStatus("SENT");
        entry.setProvider(smsGatewayService.getProviderName());
        entry.setExpiresAt(now.plus(Duration.ofMinutes(expiryMinutes)));
        entry.setUsed(false);
        entry.setIpAddress(ipAddress);
        entry.setUserAgent(truncate(userAgent, 250));
        otpLogRepository.save(entry);

        auditService.record("OTP_SENT", "AUTH", maskMobile(ownerMobile),
                "OTP dispatched via " + smsGatewayService.getProviderName(), ipAddress);

        return new OtpRequestResponse(
                "A 6-digit verification code has been sent via SMS to " + maskMobile(ownerMobile) + ".",
                expiryMinutes * 60,
                appProperties.getOtp().getResendCooldownSeconds()
        );
    }

    @Transactional(noRollbackFor = ApiException.class)
    public String verifyOtpAndCreateJwt(String rawMobile, String otp, String ipAddress, String userAgent) {
        String normalized = normalizeMobile(rawMobile);
        String ownerMobile = normalizeMobile(appProperties.getOwner().getMobileNumber());

        if (!ownerMobile.equals(normalized)) {
            auditService.record("OTP_VERIFY_REJECTED", "AUTH", maskMobile(normalized),
                    "Unauthorized OTP verification attempted", ipAddress);
            throw new ApiException(HttpStatus.FORBIDDEN, "UNAUTHORIZED_MOBILE",
                    "Access denied. Only the registered owner mobile number is authorized.");
        }

        OwnerUser owner = ensureOwnerUser(ownerMobile);
        Instant now = Instant.now();

        if (owner.getLockedUntil() != null && owner.getLockedUntil().isAfter(now)) {
            long remainingSeconds = Duration.between(now, owner.getLockedUntil()).getSeconds();
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "ACCOUNT_LOCKED",
                    "Login is temporarily locked due to repeated failed attempts. Try again in "
                            + Math.max(1, (remainingSeconds + 59) / 60) + " minute(s).");
        }

        OtpVerificationLog activeOtp = otpLogRepository
                .findTopByMobileNumberAndUsedFalseAndRequestStatusOrderByCreatedAtDesc(ownerMobile, "SENT")
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "OTP_NOT_FOUND",
                        "No active OTP found. Please request a new OTP."));

        if (activeOtp.getExpiresAt() == null || activeOtp.getExpiresAt().isBefore(now)) {
            activeOtp.setUsed(true);
            activeOtp.setFailureReason("OTP expired.");
            otpLogRepository.save(activeOtp);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "OTP_EXPIRED",
                    "This OTP has expired. Please request a new OTP.");
        }

        activeOtp.setAttemptCount(activeOtp.getAttemptCount() + 1);

        if (activeOtp.getOtpHash() == null || !passwordEncoder.matches(otp.trim(), activeOtp.getOtpHash())) {
            int maxAttempts = appProperties.getOtp().getMaxVerifyAttempts();
            owner.setFailedOtpAttempts(owner.getFailedOtpAttempts() + 1);

            if (activeOtp.getAttemptCount() >= maxAttempts || owner.getFailedOtpAttempts() >= maxAttempts) {
                activeOtp.setUsed(true);
                activeOtp.setFailureReason("Exceeded maximum verification attempts.");
                owner.setLockedUntil(now.plus(Duration.ofMinutes(appProperties.getOtp().getLockoutMinutes())));
                owner.setFailedOtpAttempts(0);
                otpLogRepository.save(activeOtp);
                ownerUserRepository.save(owner);
                auditService.record("OWNER_LOCKED", "AUTH", maskMobile(ownerMobile),
                        "Owner login temporarily locked after repeated invalid OTP attempts.", ipAddress);
                throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "ACCOUNT_LOCKED",
                        "Too many incorrect OTP attempts. Login is temporarily blocked for "
                                + appProperties.getOtp().getLockoutMinutes() + " minutes.");
            }

            otpLogRepository.save(activeOtp);
            ownerUserRepository.save(owner);
            int remaining = maxAttempts - owner.getFailedOtpAttempts();
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_OTP",
                    "Invalid OTP entered. " + remaining + " attempt(s) remaining.");
        }

        // Valid OTP - mark single-use consumed
        activeOtp.setUsed(true);
        activeOtp.setVerifiedAt(now);
        otpLogRepository.save(activeOtp);

        owner.setFailedOtpAttempts(0);
        owner.setLockedUntil(null);
        owner.setLastLoginAt(now);
        ownerUserRepository.save(owner);

        auditService.record("LOGIN_SUCCESS", "AUTH", maskMobile(ownerMobile),
                "Owner logged in successfully via OTP verification.", ipAddress);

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

    private OwnerUser ensureOwnerUser(String ownerMobile) {
        return ownerUserRepository.findByMobileNumber(ownerMobile).orElseGet(() -> {
            OwnerUser user = new OwnerUser();
            user.setOwnerName(appProperties.getOwner().getName());
            user.setMobileNumber(ownerMobile);
            return ownerUserRepository.save(user);
        });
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

    private String truncate(String s, int max) {
        if (s == null) return null;
        return s.length() <= max ? s : s.substring(0, max);
    }

    private void logOtpAttempt(
            String mobileNumber,
            String otpHash,
            String requestStatus,
            String provider,
            String ipAddress,
            String userAgent,
            String failureReason) {
        OtpVerificationLog entry = new OtpVerificationLog();
        entry.setMobileNumber(mobileNumber);
        entry.setOtpHash(otpHash);
        entry.setRequestStatus(requestStatus);
        entry.setProvider(provider);
        entry.setIpAddress(ipAddress);
        entry.setUserAgent(truncate(userAgent, 250));
        entry.setFailureReason(failureReason);
        otpLogRepository.save(entry);
    }
}
