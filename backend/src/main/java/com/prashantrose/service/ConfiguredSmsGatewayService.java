package com.prashantrose.service;

import com.prashantrose.config.AppProperties;
import com.prashantrose.exception.ApiException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;

import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.List;
import java.util.Map;

@Service
public class ConfiguredSmsGatewayService implements SmsGatewayService {

    private static final Logger log = LoggerFactory.getLogger(ConfiguredSmsGatewayService.class);
    private final AppProperties appProperties;
    private final RestClient restClient;

    public ConfiguredSmsGatewayService(AppProperties appProperties) {
        this.appProperties = appProperties;
        this.restClient = RestClient.create();
    }

    @Override
    public String getProviderName() {
        String provider = appProperties.getSms().getProvider();
        return provider == null ? "NONE" : provider.trim().toUpperCase();
    }

    @Override
    public boolean isConfigured() {
        String provider = getProviderName();
        if ("MSG91".equals(provider)) {
            var m = appProperties.getSms().getMsg91();
            return hasText(m.getAuthKey()) && hasText(m.getTemplateId());
        }
        if ("TWILIO".equals(provider)) {
            var t = appProperties.getSms().getTwilio();
            return hasText(t.getAccountSid()) && hasText(t.getAuthToken()) && hasText(t.getFromNumber());
        }
        return false;
    }

    @Override
    public void sendOtp(String mobileNumber, String otp, int expiryMinutes) {
        if (!isConfigured()) {
            throw new ApiException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "SMS_PROVIDER_NOT_CONFIGURED",
                    "SMS gateway setup is pending. Configure MSG91 or Twilio credentials in backend environment variables to send OTP via SMS."
            );
        }

        String provider = getProviderName();
        if ("MSG91".equals(provider)) {
            sendViaMsg91(mobileNumber, otp);
        } else if ("TWILIO".equals(provider)) {
            sendViaTwilio(mobileNumber, otp, expiryMinutes);
        } else {
            throw new ApiException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "SMS_PROVIDER_NOT_CONFIGURED",
                    "Unsupported SMS provider configured. Please set SMS_PROVIDER to MSG91 or TWILIO."
            );
        }
    }

    private void sendViaMsg91(String mobileNumber, String otp) {
        var msg91 = appProperties.getSms().getMsg91();
        String digitsOnly = mobileNumber.replaceAll("[^0-9]", "");

        Map<String, Object> payload = Map.of(
                "template_id", msg91.getTemplateId(),
                "sender", msg91.getSenderId(),
                "short_url", "0",
                "mobiles", digitsOnly,
                "var1", otp
        );

        try {
            restClient.post()
                    .uri("https://control.msg91.com/api/v5/flow/")
                    .header("authkey", msg91.getAuthKey())
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of(
                            "template_id", msg91.getTemplateId(),
                            "sender", msg91.getSenderId(),
                            "recipients", List.of(Map.of(
                                    "mobiles", digitsOnly,
                                    "otp", otp,
                                    "var1", otp
                            ))
                    ))
                    .retrieve()
                    .toBodilessEntity();
        } catch (Exception ex) {
            log.error("Failed to dispatch OTP SMS via MSG91: {}", ex.getMessage());
            throw new ApiException(
                    HttpStatus.BAD_GATEWAY,
                    "SMS_DELIVERY_FAILED",
                    "Unable to deliver OTP SMS via MSG91 right now. Please verify SMS gateway credentials and try again."
            );
        }
    }

    private void sendViaTwilio(String mobileNumber, String otp, int expiryMinutes) {
        var twilio = appProperties.getSms().getTwilio();
        String url = "https://api.twilio.com/2010-04-01/Accounts/" + twilio.getAccountSid() + "/Messages.json";
        String credentials = twilio.getAccountSid() + ":" + twilio.getAuthToken();
        String basicAuth = "Basic " + Base64.getEncoder().encodeToString(credentials.getBytes(StandardCharsets.UTF_8));

        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("To", mobileNumber);
        form.add("From", twilio.getFromNumber());
        form.add("Body", "PRASHANT ROSE SUPPLIERS: Your owner login OTP is " + otp + ". Valid for " + expiryMinutes + " minutes. Do not share this code.");

        try {
            restClient.post()
                    .uri(url)
                    .header("Authorization", basicAuth)
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form)
                    .retrieve()
                    .toBodilessEntity();
        } catch (Exception ex) {
            log.error("Failed to dispatch OTP SMS via Twilio: {}", ex.getMessage());
            throw new ApiException(
                    HttpStatus.BAD_GATEWAY,
                    "SMS_DELIVERY_FAILED",
                    "Unable to deliver OTP SMS via Twilio right now. Please verify SMS gateway credentials and try again."
            );
        }
    }

    private boolean hasText(String s) {
        return s != null && !s.trim().isEmpty();
    }
}
