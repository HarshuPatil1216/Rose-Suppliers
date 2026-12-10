package com.prashantrose.config;

import com.prashantrose.entity.OwnerUser;
import com.prashantrose.repository.OwnerUserRepository;
import com.prashantrose.service.AuthService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class OwnerAccountInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(OwnerAccountInitializer.class);

    private final AppProperties appProperties;
    private final OwnerUserRepository ownerUserRepository;
    private final PasswordEncoder passwordEncoder;

    public OwnerAccountInitializer(
            AppProperties appProperties,
            OwnerUserRepository ownerUserRepository,
            PasswordEncoder passwordEncoder) {
        this.appProperties = appProperties;
        this.ownerUserRepository = ownerUserRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        String ownerMobile = AuthService.normalizeMobile(appProperties.getOwner().getMobileNumber());
        String ownerName = appProperties.getOwner().getName();
        String configuredPassword = appProperties.getOwner().getPassword();

        OwnerUser owner = ownerUserRepository.findByMobileNumber(ownerMobile).orElseGet(() -> {
            OwnerUser created = new OwnerUser();
            created.setOwnerName(ownerName);
            created.setMobileNumber(ownerMobile);
            return created;
        });

        boolean changed = owner.getId() == null;
        if (!ownerName.equals(owner.getOwnerName())) {
            owner.setOwnerName(ownerName);
            changed = true;
        }

        if (configuredPassword != null && !configuredPassword.isBlank()) {
            if (owner.getPasswordHash() == null || !passwordEncoder.matches(configuredPassword, owner.getPasswordHash())) {
                owner.setPasswordHash(passwordEncoder.encode(configuredPassword));
                owner.setFailedLoginAttempts(0);
                owner.setLockedUntil(null);
                changed = true;
                log.info("Owner account password hash initialized/updated for {}", AuthService.maskMobile(ownerMobile));
            }
        } else if (owner.getPasswordHash() == null || owner.getPasswordHash().isBlank()) {
            log.warn("OWNER_PASSWORD environment variable is not set; owner password authentication is pending configuration.");
        }

        if (changed) {
            ownerUserRepository.save(owner);
        }
    }
}
