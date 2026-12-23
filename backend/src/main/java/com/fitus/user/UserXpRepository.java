package com.fitus.user;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserXpRepository extends JpaRepository<UserXp, UUID> {}
