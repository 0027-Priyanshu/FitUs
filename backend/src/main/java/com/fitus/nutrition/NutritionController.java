package com.fitus.nutrition;

import com.fitus.common.PageResponse;
import com.fitus.nutrition.NutritionDtos.DailyNutritionResponse;
import com.fitus.nutrition.NutritionDtos.FoodResponse;
import com.fitus.nutrition.NutritionDtos.LogMealEntryRequest;
import com.fitus.nutrition.NutritionDtos.MealEntryResponse;
import com.fitus.nutrition.NutritionDtos.NutritionHistoryResponse;
import com.fitus.nutrition.NutritionDtos.NutritionTargetsResponse;
import com.fitus.nutrition.NutritionDtos.UpdateMealEntryRequest;
import com.fitus.nutrition.NutritionDtos.UpdateNutritionTargetsRequest;
import com.fitus.nutrition.NutritionDtos.UpdateWaterRequest;
import com.fitus.nutrition.NutritionDtos.UpsertFoodRequest;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.Map;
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
@RequestMapping("/api/v1/nutrition")
@Tag(name = "Nutrition", description = "Food catalogue, meal logging, hydration, daily targets, and nutrition history")
public class NutritionController {

    private final NutritionService nutritionService;

    public NutritionController(NutritionService nutritionService) {
        this.nutritionService = nutritionService;
    }

    @GetMapping("/foods")
    @Operation(summary = "Search system Indian/everyday foods and user custom foods")
    public ResponseEntity<PageResponse<FoodResponse>> searchFoods(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String category,
            @RequestParam(defaultValue = "false") boolean vegOnly,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(nutritionService.searchFoods(q, category, vegOnly, page, size));
    }

    @GetMapping("/foods/{foodId}")
    @Operation(summary = "Get food details and serving sizes")
    public ResponseEntity<FoodResponse> getFood(@PathVariable UUID foodId) {
        return ResponseEntity.ok(nutritionService.getFood(foodId));
    }

    @PostMapping("/foods")
    @Operation(summary = "Create a private custom food")
    public ResponseEntity<FoodResponse> createCustomFood(@Valid @RequestBody UpsertFoodRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(nutritionService.createCustomFood(request));
    }

    @PutMapping("/foods/{foodId}")
    @Operation(summary = "Update a user-owned custom food")
    public ResponseEntity<FoodResponse> updateCustomFood(
            @PathVariable UUID foodId,
            @Valid @RequestBody UpsertFoodRequest request
    ) {
        return ResponseEntity.ok(nutritionService.updateCustomFood(foodId, request));
    }

    @DeleteMapping("/foods/{foodId}")
    @Operation(summary = "Archive (soft-delete) a user-owned custom food")
    public ResponseEntity<Void> archiveCustomFood(@PathVariable UUID foodId) {
        nutritionService.archiveCustomFood(foodId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/daily")
    @Operation(summary = "Get daily nutrition totals, targets, water intake, and meal entries")
    public ResponseEntity<DailyNutritionResponse> getDailyNutrition(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        return ResponseEntity.ok(nutritionService.getDailyNutrition(date));
    }

    @PostMapping("/meals")
    @Operation(summary = "Log a meal entry with immutable nutritional snapshot")
    public ResponseEntity<MealEntryResponse> logMealEntry(@Valid @RequestBody LogMealEntryRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(nutritionService.logMealEntry(request));
    }

    @PutMapping("/meals/{entryId}")
    @Operation(summary = "Update quantity or notes on a logged meal entry")
    public ResponseEntity<MealEntryResponse> updateMealEntry(
            @PathVariable UUID entryId,
            @Valid @RequestBody UpdateMealEntryRequest request
    ) {
        return ResponseEntity.ok(nutritionService.updateMealEntry(entryId, request));
    }

    @DeleteMapping("/meals/{entryId}")
    @Operation(summary = "Delete a logged meal entry")
    public ResponseEntity<Void> deleteMealEntry(@PathVariable UUID entryId) {
        nutritionService.deleteMealEntry(entryId);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/water")
    @Operation(summary = "Update daily water intake in milliliters")
    public ResponseEntity<Map<String, Integer>> updateWater(@Valid @RequestBody UpdateWaterRequest request) {
        return ResponseEntity.ok(Map.of("waterMl", nutritionService.updateWater(request)));
    }

    @GetMapping("/targets")
    @Operation(summary = "Get daily calorie, macro, and water targets")
    public ResponseEntity<NutritionTargetsResponse> getTargets() {
        return ResponseEntity.ok(nutritionService.getTargets());
    }

    @PutMapping("/targets")
    @Operation(summary = "Update daily nutrition targets on the user's active fitness goal")
    public ResponseEntity<NutritionTargetsResponse> updateTargets(
            @Valid @RequestBody UpdateNutritionTargetsRequest request
    ) {
        return ResponseEntity.ok(nutritionService.updateTargets(request));
    }

    @GetMapping("/history")
    @Operation(summary = "Get nutrition history summaries and averages for logged days")
    public ResponseEntity<NutritionHistoryResponse> getHistory(
            @RequestParam(required = false, defaultValue = "30D") String period,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to
    ) {
        return ResponseEntity.ok(nutritionService.getHistory(period, from, to));
    }
}
