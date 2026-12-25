package com.fitus.nutrition;

import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WaterLogRepository extends JpaRepository<WaterLog, UUID> {

    Optional<WaterLog> findByUserIdAndLocalDate(UUID userId, LocalDate localDate);
}
