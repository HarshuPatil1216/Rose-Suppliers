package com.prashantrose.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

import java.util.List;

@Configuration
@ConfigurationProperties(prefix = "app")
public class AppProperties {

    private Owner owner = new Owner();
    private Jwt jwt = new Jwt();
    private Otp otp = new Otp();
    private Sms sms = new Sms();
    private Cors cors = new Cors();

    public static class Owner {
        private String name = "Prashant Udagire";
        private String mobileNumber = "+919067758245";

        public String getName() { return name; }
        public void setName(String name) { this.name = name; }
        public String getMobileNumber() { return mobileNumber; }
        public void setMobileNumber(String mobileNumber) { this.mobileNumber = mobileNumber; }
    }

    public static class Jwt {
        private String secret;
        private long expirationMs = 86400000L;
        private String cookieName = "PRS_AUTH_TOKEN";
        private boolean cookieSecure = false;

        public String getSecret() { return secret; }
        public void setSecret(String secret) { this.secret = secret; }
        public long getExpirationMs() { return expirationMs; }
        public void setExpirationMs(long expirationMs) { this.expirationMs = expirationMs; }
        public String getCookieName() { return cookieName; }
        public void setCookieName(String cookieName) { this.cookieName = cookieName; }
        public boolean isCookieSecure() { return cookieSecure; }
        public void setCookieSecure(boolean cookieSecure) { this.cookieSecure = cookieSecure; }
    }

    public static class Otp {
        private int expiryMinutes = 5;
        private int resendCooldownSeconds = 60;
        private int maxRequestsPerHour = 6;
        private int maxVerifyAttempts = 5;
        private int lockoutMinutes = 15;

        public int getExpiryMinutes() { return expiryMinutes; }
        public void setExpiryMinutes(int expiryMinutes) { this.expiryMinutes = expiryMinutes; }
        public int getResendCooldownSeconds() { return resendCooldownSeconds; }
        public void setResendCooldownSeconds(int resendCooldownSeconds) { this.resendCooldownSeconds = resendCooldownSeconds; }
        public int getMaxRequestsPerHour() { return maxRequestsPerHour; }
        public void setMaxRequestsPerHour(int maxRequestsPerHour) { this.maxRequestsPerHour = maxRequestsPerHour; }
        public int getMaxVerifyAttempts() { return maxVerifyAttempts; }
        public void setMaxVerifyAttempts(int maxVerifyAttempts) { this.maxVerifyAttempts = maxVerifyAttempts; }
        public int getLockoutMinutes() { return lockoutMinutes; }
        public void setLockoutMinutes(int lockoutMinutes) { this.lockoutMinutes = lockoutMinutes; }
    }

    public static class Sms {
        private String provider = "NONE";
        private Msg91 msg91 = new Msg91();
        private Twilio twilio = new Twilio();

        public String getProvider() { return provider; }
        public void setProvider(String provider) { this.provider = provider; }
        public Msg91 getMsg91() { return msg91; }
        public void setMsg91(Msg91 msg91) { this.msg91 = msg91; }
        public Twilio getTwilio() { return twilio; }
        public void setTwilio(Twilio twilio) { this.twilio = twilio; }

        public static class Msg91 {
            private String authKey = "";
            private String templateId = "";
            private String senderId = "PRROSE";

            public String getAuthKey() { return authKey; }
            public void setAuthKey(String authKey) { this.authKey = authKey; }
            public String getTemplateId() { return templateId; }
            public void setTemplateId(String templateId) { this.templateId = templateId; }
            public String getSenderId() { return senderId; }
            public void setSenderId(String senderId) { this.senderId = senderId; }
        }

        public static class Twilio {
            private String accountSid = "";
            private String authToken = "";
            private String fromNumber = "";

            public String getAccountSid() { return accountSid; }
            public void setAccountSid(String accountSid) { this.accountSid = accountSid; }
            public String getAuthToken() { return authToken; }
            public void setAuthToken(String authToken) { this.authToken = authToken; }
            public String getFromNumber() { return fromNumber; }
            public void setFromNumber(String fromNumber) { this.fromNumber = fromNumber; }
        }
    }

    public static class Cors {
        private List<String> allowedOrigins = List.of("http://localhost:5173");

        public List<String> getAllowedOrigins() { return allowedOrigins; }
        public void setAllowedOrigins(List<String> allowedOrigins) { this.allowedOrigins = allowedOrigins; }
    }

    public Owner getOwner() { return owner; }
    public Jwt getJwt() { return jwt; }
    public Otp getOtp() { return otp; }
    public Sms getSms() { return sms; }
    public Cors getCors() { return cors; }
}
