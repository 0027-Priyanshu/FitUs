package com.fitus.workout;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WorkoutDayRepository extends JpaRepository<WorkoutDay, UUID> {

    List<WorkoutDay> findByWorkoutPlanIdOrderByDayOrderAsc(UUID workoutPlanId);

    List<WorkoutDay> findByWorkoutPlanIdInOrderByDayOrderAsc(Collection<UUID> planIds);

    Optional<WorkoutDay> findByIdAndWorkoutPlanId(UUID id, UUID workoutPlanId);

    Optional<WorkoutDay> findByWorkoutPlanIdAndScheduledWeekday(UUID workoutPlanId, Short scheduledWeekday);
}
