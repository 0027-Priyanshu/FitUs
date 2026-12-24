package com.fitus.workout;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface WorkoutPlanRepository extends JpaRepository<WorkoutPlan, UUID> {

    List<WorkoutPlan> findByUserIdAndDeletedAtIsNullOrderByCreatedAtDesc(UUID userId);

    List<WorkoutPlan> findByIsTemplateTrueAndDeletedAtIsNullOrderByNameAsc();

    Optional<WorkoutPlan> findByIdAndUserIdAndDeletedAtIsNull(UUID id, UUID userId);

    Optional<WorkoutPlan> findByIdAndIsTemplateTrueAndDeletedAtIsNull(UUID id);

    Optional<WorkoutPlan> findByUserIdAndIsActiveTrueAndDeletedAtIsNull(UUID userId);

    @Modifying
    @Query("UPDATE WorkoutPlan p SET p.isActive = false, p.updatedAt = :now "
            + "WHERE p.userId = :userId AND p.isActive = true AND p.deletedAt IS NULL AND p.isTemplate = false")
    int deactivateActiveForUser(@Param("userId") UUID userId, @Param("now") Instant now);
}
