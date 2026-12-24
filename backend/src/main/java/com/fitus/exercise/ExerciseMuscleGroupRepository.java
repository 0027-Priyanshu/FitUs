package com.fitus.exercise;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ExerciseMuscleGroupRepository extends JpaRepository<ExerciseMuscleGroup, ExerciseMuscleGroup.Id> {

    List<ExerciseMuscleGroup> findByIdExerciseIdIn(Collection<UUID> exerciseIds);

    @Modifying
    @Query("DELETE FROM ExerciseMuscleGroup emg WHERE emg.id.exerciseId = :exerciseId")
    int deleteByExerciseId(@Param("exerciseId") UUID exerciseId);
}
