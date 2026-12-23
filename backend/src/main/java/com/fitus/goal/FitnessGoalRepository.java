package com.fitus.goal;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface FitnessGoalRepository extends JpaRepository<FitnessGoal, UUID> {

    List<FitnessGoal> findByUserIdOrderByCreatedAtDesc(UUID userId);

    Optional<FitnessGoal> findByIdAndUserId(UUID id, UUID userId);

    Optional<FitnessGoal> findByUserIdAndIsActiveTrue(UUID userId);

    @Modifying
    @Query("UPDATE FitnessGoal g SET g.isActive = false, g.status = :status, g.updatedAt = :now "
            + "WHERE g.userId = :userId AND g.isActive = true")
    int deactivateActiveForUser(
            @Param("userId") UUID userId,
            @Param("status") String status,
            @Param("now") Instant now
    );
}
