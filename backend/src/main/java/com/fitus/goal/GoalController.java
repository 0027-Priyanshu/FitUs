package com.fitus.goal;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/goals")
@Tag(name = "Goals", description = "Authenticated user fitness goal management")
public class GoalController {

    private final GoalService goalService;

    public GoalController(GoalService goalService) {
        this.goalService = goalService;
    }

    @GetMapping
    @Operation(summary = "List current authenticated user's fitness goals")
    public ResponseEntity<List<GoalResponse>> getMyGoals() {
        return ResponseEntity.ok(goalService.getMyGoals());
    }

    @GetMapping("/{goalId}")
    @Operation(summary = "Get a specific fitness goal owned by the current user")
    public ResponseEntity<GoalResponse> getMyGoal(@PathVariable UUID goalId) {
        return ResponseEntity.ok(goalService.getMyGoal(goalId));
    }

    @PostMapping
    @Operation(summary = "Create a new fitness goal for the current user")
    public ResponseEntity<GoalResponse> createGoal(@Valid @RequestBody CreateGoalRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(goalService.createGoal(request));
    }

    @PutMapping("/{goalId}")
    @Operation(summary = "Update an existing fitness goal owned by the current user")
    public ResponseEntity<GoalResponse> updateGoal(
            @PathVariable UUID goalId,
            @Valid @RequestBody UpdateGoalRequest request
    ) {
        return ResponseEntity.ok(goalService.updateGoal(goalId, request));
    }
}
