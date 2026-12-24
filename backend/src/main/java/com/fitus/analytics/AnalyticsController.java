package com.fitus.analytics;

import com.fitus.analytics.AnalyticsDtos.AnalyticsOverviewResponse;
import com.fitus.analytics.AnalyticsDtos.BodyProgressResponse;
import com.fitus.analytics.AnalyticsDtos.ExerciseStrengthResponse;
import com.fitus.analytics.AnalyticsDtos.InsightsResponse;
import com.fitus.analytics.AnalyticsDtos.MuscleAnalyticsResponse;
import com.fitus.analytics.AnalyticsDtos.PersonalRecordItem;
import com.fitus.analytics.AnalyticsDtos.StrengthExerciseOption;
import com.fitus.analytics.AnalyticsDtos.WorkoutAnalyticsResponse;
import com.fitus.common.PageResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/analytics")
@Tag(name = "Fitness Analytics", description = "Read-only progress, strength, PR, volume, muscle, and insight analytics")
public class AnalyticsController {

    private final BodyProgressService bodyProgressService;
    private final StrengthAnalyticsService strengthAnalyticsService;
    private final WorkoutAnalyticsService workoutAnalyticsService;
    private final InsightsService insightsService;

    public AnalyticsController(
            BodyProgressService bodyProgressService,
            StrengthAnalyticsService strengthAnalyticsService,
            WorkoutAnalyticsService workoutAnalyticsService,
            InsightsService insightsService
    ) {
        this.bodyProgressService = bodyProgressService;
        this.strengthAnalyticsService = strengthAnalyticsService;
        this.workoutAnalyticsService = workoutAnalyticsService;
        this.insightsService = insightsService;
    }

    @GetMapping("/overview")
    @Operation(summary = "Unified KPI overview for the selected period")
    public ResponseEntity<AnalyticsOverviewResponse> getOverview(
            @RequestParam(required = false, defaultValue = "30D") String period,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to
    ) {
        return ResponseEntity.ok(workoutAnalyticsService.getOverview(period, from, to));
    }

    @GetMapping("/body")
    @Operation(summary = "Body weight, body fat, and active goal progress")
    public ResponseEntity<BodyProgressResponse> getBodyProgress(
            @RequestParam(required = false, defaultValue = "30D") String period,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to
    ) {
        return ResponseEntity.ok(bodyProgressService.getBodyProgress(period, from, to));
    }

    @GetMapping("/strength/exercises")
    @Operation(summary = "List exercises with completed working sets for the authenticated user")
    public ResponseEntity<List<StrengthExerciseOption>> listStrengthExercises() {
        return ResponseEntity.ok(strengthAnalyticsService.listEligibleExercises());
    }

    @GetMapping("/strength/{exerciseId}")
    @Operation(summary = "Exercise-specific strength progression, e1RM, and personal records")
    public ResponseEntity<ExerciseStrengthResponse> getExerciseStrength(
            @PathVariable UUID exerciseId,
            @RequestParam(required = false, defaultValue = "90D") String period,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to
    ) {
        return ResponseEntity.ok(strengthAnalyticsService.getExerciseProgression(exerciseId, period, from, to));
    }

    @GetMapping("/personal-records")
    @Operation(summary = "Paginated personal records across completed exercises")
    public ResponseEntity<PageResponse<PersonalRecordItem>> getPersonalRecords(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size
    ) {
        return ResponseEntity.ok(strengthAnalyticsService.getPersonalRecords(from, to, page, size));
    }

    @GetMapping("/workouts")
    @Operation(summary = "Workout frequency, duration, working volume, and streak analytics")
    public ResponseEntity<WorkoutAnalyticsResponse> getWorkoutAnalytics(
            @RequestParam(required = false, defaultValue = "30D") String period,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to
    ) {
        return ResponseEntity.ok(workoutAnalyticsService.getWorkoutAnalytics(period, from, to));
    }

    @GetMapping("/muscles")
    @Operation(summary = "Muscle-group weighted working-set distribution (primary=1.0, secondary=0.5)")
    public ResponseEntity<MuscleAnalyticsResponse> getMuscleAnalytics(
            @RequestParam(required = false, defaultValue = "30D") String period,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to
    ) {
        return ResponseEntity.ok(workoutAnalyticsService.getMuscleAnalytics(period, from, to));
    }

    @GetMapping("/insights")
    @Operation(summary = "Informational weekly/monthly comparisons, muscle observations, and plateau indicators")
    public ResponseEntity<InsightsResponse> getInsights() {
        return ResponseEntity.ok(insightsService.getInsights());
    }
}
