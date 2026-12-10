package com.prashantrose.dto;

import jakarta.validation.constraints.NotBlank;

public class AuthDtos {

    public record LoginRequest(
            @NotBlank(message = "Mobile number is required.")
            String mobileNumber,

            @NotBlank(message = "Password is required.")
            String password
    ) {}

    public record AuthStatusResponse(
            boolean authenticated,
            String ownerName,
            String maskedMobile,
            boolean passwordConfigured
    ) {}

    public record AuthSuccessResponse(
            String message,
            String ownerName,
            String maskedMobile
    ) {}
}
