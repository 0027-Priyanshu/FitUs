package com.fitus.workout;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface WorkoutSessionRepository extends JpaRepository<WorkoutSession, UUID> {

    Optional<WorkoutSession> findByIdAndUserIdAndDeletedAtIsNull(UUID id, UUID userId);

    @Query("""
            SELECT s FROM WorkoutSession s
            WHERE s.userId = :userId
              AND s.deletedAt IS NULL
              AND s.status IN ('IN_PROGRESS', 'PAUSED')
            """)
    Optional<WorkoutSession> findActiveByUserId(@Param("userId") UUID userId);

    @Query("""
            SELECT s FROM WorkoutSession s
            WHERE s.userId = :userId
              AND s.deletedAt IS NULL
              AND (:status IS NULL OR s.status = :status)
              AND (:workoutPlanId IS NULL OR s.workoutPlanId = :workoutPlanId)
              AND (:fromDate IS NULL OR s.localDate >= :fromDate)
              AND (:toDate IS NULL OR s.localDate <= :toDate)
            ORDER BY COALESCE(s.completedAt, s.startedAt) DESC, s.id DESC
            """)
    Page<WorkoutSession> findHistory(
            @Param("userId") UUID userId,
            @Param("status") String status,
            @Param("workoutPlanId") UUID workoutPlanId,
            @Param("fromDate") LocalDate fromDate,
            @Param("toDate") LocalDate toDate,
            Pageable pageable
    );

    @Query("""
            SELECT s FROM WorkoutSession s
            WHERE s.userId = :userId
              AND s.deletedAt IS NULL
              AND s.status = 'COMPLETED'
              AND (:fromDate IS NULL OR s.localDate >= :fromDate)
              AND (:toDate IS NULL OR s.localDate <= :toDate)
            ORDER BY s.localDate ASC, s.completedAt ASC, s.id ASC
            """)
    List<WorkoutSession> findCompletedInRange(
            @Param("userId") UUID userId,
            @Param("fromDate") LocalDate fromDate,
            @Param("toDate") LocalDate toDate
    );

    @Query("""
            SELECT DISTINCT s.localDate FROM WorkoutSession s
            WHERE s.userId = :userId
              AND s.deletedAt IS NULL
              AND s.status = 'COMPLETED'
            ORDER BY s.localDate ASC
            """)
    List<LocalDate> findDistinctCompletedDatesByUserId(@Param("userId") UUID userId);
}
