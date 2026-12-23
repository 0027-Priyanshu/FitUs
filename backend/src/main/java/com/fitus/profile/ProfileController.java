package com.fitus.profile;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/profiles/me")
@Tag(name = "Profiles", description = "Authenticated user profile and weight history management")
public class ProfileController {

    private final ProfileService profileService;

    public ProfileController(ProfileService profileService) {
        this.profileService = profileService;
    }

    @GetMapping
    @Operation(summary = "Get current authenticated user's profile")
    public ResponseEntity<ProfileResponse> getMyProfile() {
        return ResponseEntity.ok(profileService.getMyProfile());
    }

    @PutMapping
    @Operation(summary = "Update current authenticated user's profile")
    public ResponseEntity<ProfileResponse> updateMyProfile(@Valid @RequestBody UpdateProfileRequest request) {
        return ResponseEntity.ok(profileService.updateMyProfile(request));
    }

    @GetMapping("/weight-history")
    @Operation(summary = "Get current authenticated user's weight history")
    public ResponseEntity<List<WeightHistoryResponse>> getMyWeightHistory() {
        return ResponseEntity.ok(profileService.getMyWeightHistory());
    }

    @PostMapping("/weight-history")
    @Operation(summary = "Record a new weight measurement for the current user")
    public ResponseEntity<WeightHistoryResponse> recordWeightEntry(
            @Valid @RequestBody CreateWeightEntryRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(profileService.recordWeightEntry(request));
    }
}
