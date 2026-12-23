package com.fitus.user;

import com.fitus.common.ApiException;
import com.fitus.profile.UserProfileRepository;
import com.fitus.security.CurrentUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.Instant;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/users")
@Tag(name = "Users", description = "Authenticated account summary")
public class UserController {

    private final UserRepository userRepository;
    private final UserProfileRepository profileRepository;
    private final UserXpRepository userXpRepository;

    public UserController(
            UserRepository userRepository,
            UserProfileRepository profileRepository,
            UserXpRepository userXpRepository
    ) {
        this.userRepository = userRepository;
        this.profileRepository = profileRepository;
        this.userXpRepository = userXpRepository;
    }

    @GetMapping("/me")
    @Transactional(readOnly = true)
    @Operation(summary = "Get current authenticated user summary")
    public CurrentUserResponse getCurrentUser() {
        UUID userId = CurrentUser.requireUserId();
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Not Found", "User not found.", "user-not-found"));

        var profile = profileRepository.findById(userId).orElse(null);
        var xp = userXpRepository.findById(userId).orElse(null);

        return new CurrentUserResponse(
                user.getId(),
                user.getEmail(),
                user.getRole().name(),
                user.getStatus().name(),
                user.isEmailVerified(),
                profile != null ? profile.getDisplayName() : null,
                profile != null && profile.getOnboardingCompletedAt() != null,
                xp != null ? xp.getTotalXp() : 0L,
                xp != null ? xp.getCurrentLevel() : 1,
                xp != null ? xp.getDailyStreakCurrent() : 0,
                xp != null ? xp.getDailyStreakLongest() : 0,
                xp != null ? xp.getWeeklyStreakCurrent() : 0,
                xp != null ? xp.getWeeklyStreakLongest() : 0,
                user.getCreatedAt()
        );
    }

    public record CurrentUserResponse(
            UUID id,
            String email,
            String role,
            String status,
            boolean emailVerified,
            String displayName,
            boolean onboardingCompleted,
            long totalXp,
            int currentLevel,
            int dailyStreakCurrent,
            int dailyStreakLongest,
            int weeklyStreakCurrent,
            int weeklyStreakLongest,
            Instant createdAt
    ) {}
}
