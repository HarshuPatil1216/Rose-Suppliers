package com.prashantrose.repository;

import com.prashantrose.entity.OtpVerificationLog;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.Instant;
import java.util.Optional;

public interface OtpVerificationLogRepository extends JpaRepository<OtpVerificationLog, Long> {
    Optional<OtpVerificationLog> findTopByMobileNumberAndRequestStatusOrderByCreatedAtDesc(String mobileNumber, String requestStatus);
    Optional<OtpVerificationLog> findTopByMobileNumberAndUsedFalseAndRequestStatusOrderByCreatedAtDesc(String mobileNumber, String requestStatus);
    long countByMobileNumberAndRequestStatusAndCreatedAtAfter(String mobileNumber, String requestStatus, Instant after);
}
