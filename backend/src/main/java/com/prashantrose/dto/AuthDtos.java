package com.prashantrose.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public class AuthDtos {

    public record RequestOtpRequest(
            @NotBlank(message = "Mobile number is required.")
            String mobileNumber
    ) {}

    public record VerifyOtpRequest(
            @NotBlank(message = "Mobile number is required.")
            String mobileNumber,

            @NotBlank(message = "OTP is required.")
            @Pattern(regexp = "^[0-9]{6}$", message = "OTP must be a 6-digit number.")
            String otp
    ) {}

    public record AuthStatusResponse(
            boolean authenticated,
            String ownerName,
            String maskedMobile,
            boolean smsConfigured,
            String smsProvider,
            String setupStatus
    ) {}

    public record OtpRequestResponse(
            String message,
            int expiresInSeconds,
            int cooldownSeconds
    ) {}

    public record AuthSuccessResponse(
            String message,
            String ownerName,
            String maskedMobile
    ) {}
}
