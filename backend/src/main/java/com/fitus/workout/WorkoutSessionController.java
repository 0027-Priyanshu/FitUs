package com.fitus.workout;

import com.fitus.common.PageResponse;
import com.fitus.workout.WorkoutDtos.CompleteSessionRequest;
import com.fitus.workout.WorkoutDtos.StartWorkoutSessionRequest;
import com.fitus.workout.WorkoutDtos.UpdateWorkoutHistoryRequest;
import com.fitus.workout.WorkoutDtos.UpsertWorkoutSetRequest;
import com.fitus.workout.WorkoutDtos.WorkoutHistorySummaryResponse;
import com.fitus.workout.WorkoutDtos.WorkoutSessionDetailResponse;
import com.fitus.workout.WorkoutDtos.WorkoutSetResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.time.LocalDate;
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
@RequestMapping("/api/v1/workout-sessions")
@Tag(name = "Workout Sessions", description = "Active workout session lifecycle, set tracking, and atomic completion")
public class WorkoutSessionController {

    private final WorkoutSessionService sessionService;

    public WorkoutSessionController(WorkoutSessionService sessionService) {
        this.sessionService = sessionService;
    }

    @PostMapping
    @Operation(summary = "Start a workout session (idempotent on client-generated UUID)")
    public ResponseEntity<WorkoutSessionDetailResponse> startSession(
            @Valid @RequestBody StartWorkoutSessionRequest request
    ) {
        WorkoutSessionService.StartResult result = sessionService.startSession(request);
        return ResponseEntity.status(result.created() ? HttpStatus.CREATED : HttpStatus.OK)
                .body(result.session());
    }

    @GetMapping
    @Operation(summary = "List authenticated user's workout history (completed by default)")
    public ResponseEntity<PageResponse<WorkoutHistorySummaryResponse>> getHistory(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) UUID planId,
            @RequestParam(required = false, defaultValue = "COMPLETED") String status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size
    ) {
        return ResponseEntity.ok(sessionService.getHistory(from, to, planId, status, page, size));
    }

    @GetMapping("/active")
    @Operation(summary = "Get current active or paused workout session")
    public ResponseEntity<WorkoutSessionDetailResponse> getActiveSession() {
        return sessionService.getActiveSession()
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.noContent().build());
    }

    @GetMapping("/{sessionId}")
    @Operation(summary = "Get workout session detail with sets")
    public ResponseEntity<WorkoutSessionDetailResponse> getSession(@PathVariable UUID sessionId) {
        return ResponseEntity.ok(sessionService.getSession(sessionId));
    }

    @PutMapping("/{sessionId}")
    @Operation(summary = "Update permitted metadata (title, notes, rating) on a completed workout session")
    public ResponseEntity<WorkoutSessionDetailResponse> updateHistorySession(
            @PathVariable UUID sessionId,
            @Valid @RequestBody UpdateWorkoutHistoryRequest request
    ) {
        return ResponseEntity.ok(sessionService.updateHistorySession(sessionId, request));
    }

    @DeleteMapping("/{sessionId}")
    @Operation(summary = "Soft-delete a completed or abandoned workout session from history")
    public ResponseEntity<Void> deleteHistorySession(@PathVariable UUID sessionId) {
        sessionService.deleteHistorySession(sessionId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{sessionId}/pause")
    @Operation(summary = "Pause an in-progress workout session")
    public ResponseEntity<WorkoutSessionDetailResponse> pauseSession(@PathVariable UUID sessionId) {
        return ResponseEntity.ok(sessionService.pauseSession(sessionId));
    }

    @PostMapping("/{sessionId}/resume")
    @Operation(summary = "Resume a paused workout session")
    public ResponseEntity<WorkoutSessionDetailResponse> resumeSession(@PathVariable UUID sessionId) {
        return ResponseEntity.ok(sessionService.resumeSession(sessionId));
    }

    @PostMapping("/{sessionId}/abandon")
    @Operation(summary = "Abandon an active or paused workout session")
    public ResponseEntity<Void> abandonSession(@PathVariable UUID sessionId) {
        sessionService.abandonSession(sessionId);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{sessionId}/sets/{setId}")
    @Operation(summary = "Idempotently create or update a set inside an active session")
    public ResponseEntity<WorkoutSetResponse> upsertSet(
            @PathVariable UUID sessionId,
            @PathVariable UUID setId,
            @Valid @RequestBody UpsertWorkoutSetRequest request
    ) {
        return ResponseEntity.ok(sessionService.upsertSet(sessionId, setId, request));
    }

    @DeleteMapping("/{sessionId}/sets/{setId}")
    @Operation(summary = "Delete a set from an active session")
    public ResponseEntity<Void> deleteSet(
            @PathVariable UUID sessionId,
            @PathVariable UUID setId
    ) {
        sessionService.deleteSet(sessionId, setId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{sessionId}/complete")
    @Operation(summary = "Atomically complete a workout session and write WORKOUT_COMPLETED outbox event")
    public ResponseEntity<WorkoutSessionDetailResponse> completeSession(
            @PathVariable UUID sessionId,
            @Valid @RequestBody(required = false) CompleteSessionRequest request
    ) {
        return ResponseEntity.ok(sessionService.completeSession(sessionId, request));
    }
}
