package com.prashantrose.repository;

import com.prashantrose.entity.OwnerUser;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface OwnerUserRepository extends JpaRepository<OwnerUser, Long> {
    Optional<OwnerUser> findByMobileNumber(String mobileNumber);
}
