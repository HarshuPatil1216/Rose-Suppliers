package com.prashantrose.service;

public interface SmsGatewayService {
    boolean isConfigured();
    String getProviderName();
    void sendOtp(String mobileNumber, String otp, int expiryMinutes);
}
