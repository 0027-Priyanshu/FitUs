package com.fitus.workout;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface WorkoutExerciseRepository extends JpaRepository<WorkoutExercise, UUID> {

    List<WorkoutExercise> findByWorkoutDayIdOrderBySortOrderAsc(UUID workoutDayId);

    List<WorkoutExercise> findByWorkoutDayIdInOrderBySortOrderAsc(Collection<UUID> dayIds);

    @Modifying
    @Query("DELETE FROM WorkoutExercise we WHERE we.workoutDayId = :dayId")
    int deleteByWorkoutDayId(@Param("dayId") UUID dayId);
}
