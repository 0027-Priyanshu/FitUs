package com.fitus.workout;

import com.fitus.workout.WorkoutDtos.CreateWorkoutPlanRequest;
import com.fitus.workout.WorkoutDtos.ReorderExercisesRequest;
import com.fitus.workout.WorkoutDtos.UpdateDayScheduleRequest;
import com.fitus.workout.WorkoutDtos.UpdateWorkoutPlanRequest;
import com.fitus.workout.WorkoutDtos.WeeklyScheduleResponse;
import com.fitus.workout.WorkoutDtos.WorkoutDayResponse;
import com.fitus.workout.WorkoutDtos.WorkoutPlanDetailResponse;
import com.fitus.workout.WorkoutDtos.WorkoutPlanSummaryResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Workout Plans & Schedule", description = "Workout routine management, cloning, reordering, and recurring weekly schedule")
public class WorkoutPlanController {

    private final WorkoutPlanService planService;

    public WorkoutPlanController(WorkoutPlanService planService) {
        this.planService = planService;
    }

    @GetMapping("/workout-plans")
    @Operation(summary = "List user workout plans (optionally include system templates)")
    public ResponseEntity<List<WorkoutPlanSummaryResponse>> listPlans(
            @RequestParam(defaultValue = "false") boolean includeTemplates
    ) {
        return ResponseEntity.ok(planService.listPlans(includeTemplates));
    }

    @GetMapping("/workout-plans/{planId}")
    @Operation(summary = "Get workout plan details with ordered days and exercises")
    public ResponseEntity<WorkoutPlanDetailResponse> getPlan(@PathVariable UUID planId) {
        return ResponseEntity.ok(planService.getPlanDetail(planId));
    }

    @PostMapping("/workout-plans")
    @Operation(summary = "Create a workout plan with optional nested days and exercises")
    public ResponseEntity<WorkoutPlanDetailResponse> createPlan(
            @Valid @RequestBody CreateWorkoutPlanRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(planService.createPlan(request));
    }

    @PutMapping("/workout-plans/{planId}")
    @Operation(summary = "Update workout plan metadata or active status")
    public ResponseEntity<WorkoutPlanDetailResponse> updatePlan(
            @PathVariable UUID planId,
            @Valid @RequestBody UpdateWorkoutPlanRequest request
    ) {
        return ResponseEntity.ok(planService.updatePlan(planId, request));
    }

    @DeleteMapping("/workout-plans/{planId}")
    @Operation(summary = "Soft-delete a user-owned workout plan")
    public ResponseEntity<Void> deletePlan(@PathVariable UUID planId) {
        planService.deletePlan(planId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/workout-plans/{planId}/clone")
    @Operation(summary = "Clone a system template or owned plan into a new user-owned plan")
    public ResponseEntity<WorkoutPlanDetailResponse> clonePlan(@PathVariable UUID planId) {
        return ResponseEntity.status(HttpStatus.CREATED).body(planService.cloneTemplate(planId));
    }

    @PutMapping("/workout-plans/{planId}/days/{dayId}/exercises")
    @Operation(summary = "Atomically replace and reorder exercises for a workout day")
    public ResponseEntity<WorkoutPlanDetailResponse> reorderDayExercises(
            @PathVariable UUID planId,
            @PathVariable UUID dayId,
            @Valid @RequestBody ReorderExercisesRequest request
    ) {
        return ResponseEntity.ok(planService.reorderDayExercises(planId, dayId, request));
    }

    @GetMapping("/workouts/schedule")
    @Operation(summary = "Get the recurring Monday–Sunday schedule from the user's active plan")
    public ResponseEntity<WeeklyScheduleResponse> getSchedule(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate weekStart
    ) {
        return ResponseEntity.ok(planService.getWeeklySchedule(weekStart));
    }

    @PutMapping("/workout-plans/{planId}/days/{dayId}/schedule")
    @Operation(summary = "Assign weekday or toggle rest-day flag for a workout day")
    public ResponseEntity<WorkoutDayResponse> updateDaySchedule(
            @PathVariable UUID planId,
            @PathVariable UUID dayId,
            @Valid @RequestBody UpdateDayScheduleRequest request
    ) {
        return ResponseEntity.ok(planService.updateDaySchedule(planId, dayId, request));
    }
}
