package com.fitus.workout;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface WorkoutSetRepository extends JpaRepository<WorkoutSet, UUID> {

    List<WorkoutSet> findByWorkoutSessionIdOrderByExerciseNameSnapshotAscSetOrderAsc(UUID workoutSessionId);

    Optional<WorkoutSet> findByIdAndWorkoutSessionId(UUID id, UUID workoutSessionId);

    @Query("""
            SELECT ws.workoutSessionId AS sessionId,
                   COUNT(ws.id) AS completedSetCount,
                   COUNT(DISTINCT ws.exerciseNameSnapshot) AS exerciseCount
            FROM WorkoutSet ws
            WHERE ws.workoutSessionId IN :sessionIds
              AND ws.isCompleted = true
            GROUP BY ws.workoutSessionId
            """)
    List<SessionSetSummary> summarizeCompletedBySessionIds(@Param("sessionIds") Collection<UUID> sessionIds);

    @Query("""
            SELECT s.id AS sessionId,
                   s.localDate AS localDate,
                   ws.exerciseId AS exerciseId,
                   ws.exerciseNameSnapshot AS exerciseName,
                   ws.setType AS setType,
                   ws.reps AS reps,
                   ws.weightKg AS weightKg,
                   ws.completedAt AS completedAt
            FROM WorkoutSet ws
            JOIN WorkoutSession s ON s.id = ws.workoutSessionId
            WHERE s.userId = :userId
              AND s.deletedAt IS NULL
              AND s.status = 'COMPLETED'
              AND ws.isCompleted = true
              AND ws.setType <> 'WARMUP'
              AND (:fromDate IS NULL OR s.localDate >= :fromDate)
              AND (:toDate IS NULL OR s.localDate <= :toDate)
            ORDER BY s.localDate ASC, ws.completedAt ASC, ws.id ASC
            """)
    List<EligibleCompletedSetRow> findEligibleCompletedSetsForUser(
            @Param("userId") UUID userId,
            @Param("fromDate") LocalDate fromDate,
            @Param("toDate") LocalDate toDate
    );

    @Query("""
            SELECT s.id AS sessionId,
                   s.localDate AS localDate,
                   ws.exerciseId AS exerciseId,
                   ws.exerciseNameSnapshot AS exerciseName,
                   ws.setType AS setType,
                   ws.reps AS reps,
                   ws.weightKg AS weightKg,
                   ws.completedAt AS completedAt
            FROM WorkoutSet ws
            JOIN WorkoutSession s ON s.id = ws.workoutSessionId
            WHERE s.userId = :userId
              AND s.deletedAt IS NULL
              AND s.status = 'COMPLETED'
              AND ws.isCompleted = true
              AND ws.setType <> 'WARMUP'
              AND ws.exerciseId = :exerciseId
              AND (:fromDate IS NULL OR s.localDate >= :fromDate)
              AND (:toDate IS NULL OR s.localDate <= :toDate)
            ORDER BY s.localDate ASC, ws.completedAt ASC, ws.id ASC
            """)
    List<EligibleCompletedSetRow> findEligibleSetsForExercise(
            @Param("userId") UUID userId,
            @Param("exerciseId") UUID exerciseId,
            @Param("fromDate") LocalDate fromDate,
            @Param("toDate") LocalDate toDate
    );

    interface SessionSetSummary {
        UUID getSessionId();
        long getCompletedSetCount();
        long getExerciseCount();
    }

    interface EligibleCompletedSetRow {
        UUID getSessionId();
        LocalDate getLocalDate();
        UUID getExerciseId();
        String getExerciseName();
        String getSetType();
        Short getReps();
        BigDecimal getWeightKg();
        Instant getCompletedAt();
    }
}
