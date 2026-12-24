package com.fitus.exercise;

import com.fitus.exercise.ExerciseDtos.CreateExerciseRequest;
import com.fitus.exercise.ExerciseDtos.ExerciseDetailResponse;
import com.fitus.exercise.ExerciseDtos.ExerciseSummaryResponse;
import com.fitus.exercise.ExerciseDtos.MuscleGroupResponse;
import com.fitus.exercise.ExerciseDtos.PageResponse;
import com.fitus.exercise.ExerciseDtos.UpdateExerciseRequest;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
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
@RequestMapping("/api/v1/exercises")
@Tag(name = "Exercises", description = "System and user-owned custom exercise library")
public class ExerciseController {

    private final ExerciseService exerciseService;

    public ExerciseController(ExerciseService exerciseService) {
        this.exerciseService = exerciseService;
    }

    @GetMapping("/muscle-groups")
    @Operation(summary = "List muscle group taxonomy")
    public ResponseEntity<List<MuscleGroupResponse>> listMuscleGroups() {
        return ResponseEntity.ok(exerciseService.listMuscleGroups());
    }

    @GetMapping
    @Operation(summary = "Search and filter visible exercises (paginated)")
    public ResponseEntity<PageResponse<ExerciseSummaryResponse>> searchExercises(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String muscle,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String equipment,
            @RequestParam(required = false) String difficulty,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(
                exerciseService.searchExercises(q, muscle, category, equipment, difficulty, page, size));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get exercise details")
    public ResponseEntity<ExerciseDetailResponse> getExercise(@PathVariable UUID id) {
        return ResponseEntity.ok(exerciseService.getExercise(id));
    }

    @PostMapping
    @Operation(summary = "Create a private custom exercise")
    public ResponseEntity<ExerciseDetailResponse> createCustomExercise(
            @Valid @RequestBody CreateExerciseRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(exerciseService.createCustomExercise(request));
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update a user-owned custom exercise")
    public ResponseEntity<ExerciseDetailResponse> updateCustomExercise(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateExerciseRequest request
    ) {
        return ResponseEntity.ok(exerciseService.updateCustomExercise(id, request));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Soft-delete (archive) a user-owned custom exercise")
    public ResponseEntity<Void> archiveCustomExercise(@PathVariable UUID id) {
        exerciseService.archiveCustomExercise(id);
        return ResponseEntity.noContent().build();
    }
}
