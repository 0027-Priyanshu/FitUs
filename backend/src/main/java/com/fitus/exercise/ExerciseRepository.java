package com.fitus.exercise;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ExerciseRepository extends JpaRepository<Exercise, UUID> {

    @Query("""
            SELECT e FROM Exercise e
            WHERE e.deletedAt IS NULL
              AND (e.isSystem = TRUE OR e.createdByUserId = :userId)
              AND (:qPattern IS NULL OR LOWER(e.name) LIKE :qPattern)
              AND (:category IS NULL OR e.category = :category)
              AND (:equipment IS NULL OR e.equipment = :equipment)
              AND (:difficulty IS NULL OR e.difficulty = :difficulty)
              AND (:muscleSlug IS NULL OR EXISTS (
                  SELECT 1 FROM ExerciseMuscleGroup emg, MuscleGroup mg
                  WHERE emg.id.exerciseId = e.id
                    AND emg.id.muscleGroupId = mg.id
                    AND LOWER(mg.slug) = :muscleSlug
              ))
            ORDER BY e.name ASC
            """)
    Page<Exercise> searchVisible(
            @Param("userId") UUID userId,
            @Param("qPattern") String qPattern,
            @Param("muscleSlug") String muscleSlug,
            @Param("category") String category,
            @Param("equipment") String equipment,
            @Param("difficulty") String difficulty,
            Pageable pageable
    );

    @Query("""
            SELECT e FROM Exercise e
            WHERE e.id = :id
              AND e.deletedAt IS NULL
              AND (e.isSystem = TRUE OR e.createdByUserId = :userId)
            """)
    Optional<Exercise> findVisibleById(@Param("id") UUID id, @Param("userId") UUID userId);

    Optional<Exercise> findByIdAndDeletedAtIsNull(UUID id);
}
