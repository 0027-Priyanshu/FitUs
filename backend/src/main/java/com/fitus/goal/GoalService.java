package com.fitus.goal;

import com.fitus.common.ApiException;
import com.fitus.common.AuditLogService;
import com.fitus.profile.UserProfileRepository;
import com.fitus.security.CurrentUser;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.DateTimeException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class GoalService {

    private final FitnessGoalRepository goalRepository;
    private final UserProfileRepository profileRepository;
    private final AuditLogService auditLogService;
    private final Clock clock;

    public GoalService(
            FitnessGoalRepository goalRepository,
            UserProfileRepository profileRepository,
            AuditLogService auditLogService,
            Clock clock
    ) {
        this.goalRepository = goalRepository;
        this.profileRepository = profileRepository;
        this.auditLogService = auditLogService;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<GoalResponse> getMyGoals() {
        UUID userId = CurrentUser.requireUserId();
        return goalRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(GoalResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public GoalResponse getMyGoal(UUID goalId) {
        UUID userId = CurrentUser.requireUserId();
        return GoalResponse.from(findOwnedGoalOrThrow(goalId, userId));
    }

    @Transactional
    public GoalResponse createGoal(CreateGoalRequest request) {
        UUID userId = CurrentUser.requireUserId();
        Instant now = clock.instant();

        validateTargetDate(request.targetDate(), resolveUserZone(userId));

        // Maintain partial unique index: at most one active goal per user
        goalRepository.deactivateActiveForUser(userId, "PAUSED", now);

        FitnessGoal goal = new FitnessGoal(
                UUID.randomUUID(),
                userId,
                request.goalType(),
                trimToNull(request.title()),
                scaleMeasurement(request.startWeightKg()),
                scaleMeasurement(request.targetWeightKg()),
                scaleMeasurement(request.targetWeeklyRateKg()),
                request.weeklyWorkoutTarget(),
                request.targetDate(),
                request.dailyCalorieTarget(),
                request.proteinTargetG(),
                request.carbsTargetG(),
                request.fatTargetG(),
                request.waterTargetMl(),
                now
        );

        FitnessGoal saved = goalRepository.save(goal);

        Map<String, Object> metadata = new LinkedHashMap<>();
        metadata.put("goalType", saved.getGoalType());
        metadata.put("status", saved.getStatus());
        auditLogService.record(userId, "GOAL_CREATED", "fitness_goals", saved.getId(), metadata);

        return GoalResponse.from(saved);
    }

    @Transactional
    public GoalResponse updateGoal(UUID goalId, UpdateGoalRequest request) {
        UUID userId = CurrentUser.requireUserId();
        FitnessGoal goal = findOwnedGoalOrThrow(goalId, userId);
        Instant now = clock.instant();

        validateTargetDate(request.targetDate(), resolveUserZone(userId));

        String resolvedStatus = request.status();
        Boolean resolvedActive = request.isActive();

        if (resolvedStatus != null) {
            if ("ACTIVE".equals(resolvedStatus)) {
                resolvedActive = true;
            } else {
                resolvedActive = false;
            }
        } else if (resolvedActive != null) {
            resolvedStatus = resolvedActive ? "ACTIVE" : ("ACTIVE".equals(goal.getStatus()) ? "PAUSED" : goal.getStatus());
        }

        if (Boolean.TRUE.equals(resolvedActive) && !goal.isActive()) {
            goalRepository.deactivateActiveForUser(userId, "PAUSED", now);
        }

        goal.update(
                request.goalType(),
                trimToNull(request.title()),
                scaleMeasurement(request.startWeightKg()),
                scaleMeasurement(request.targetWeightKg()),
                scaleMeasurement(request.targetWeeklyRateKg()),
                request.weeklyWorkoutTarget(),
                request.targetDate(),
                request.dailyCalorieTarget(),
                request.proteinTargetG(),
                request.carbsTargetG(),
                request.fatTargetG(),
                request.waterTargetMl(),
                resolvedStatus,
                resolvedActive,
                now
        );

        FitnessGoal saved = goalRepository.save(goal);

        Map<String, Object> metadata = new LinkedHashMap<>();
        metadata.put("goalType", saved.getGoalType());
        metadata.put("status", saved.getStatus());
        metadata.put("isActive", saved.isActive());
        auditLogService.record(userId, "GOAL_UPDATED", "fitness_goals", saved.getId(), metadata);

        return GoalResponse.from(saved);
    }

    private FitnessGoal findOwnedGoalOrThrow(UUID goalId, UUID userId) {
        return goalRepository.findByIdAndUserId(goalId, userId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND,
                        "Goal Not Found",
                        "Fitness goal could not be found.",
                        "goal-not-found"
                ));
    }

    private ZoneId resolveUserZone(UUID userId) {
        return profileRepository.findById(userId)
                .map(p -> {
                    try {
                        return ZoneId.of(p.getTimezone());
                    } catch (DateTimeException ex) {
                        return ZoneId.of("UTC");
                    }
                })
                .orElse(ZoneId.of("UTC"));
    }

    private void validateTargetDate(LocalDate targetDate, ZoneId userZone) {
        if (targetDate == null) {
            return;
        }
        LocalDate today = LocalDate.now(clock.withZone(userZone));
        if (targetDate.isBefore(today)) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid Target Date",
                    "Goal target date cannot be in the past for your timezone.",
                    "invalid-target-date"
            );
        }
    }

    private BigDecimal scaleMeasurement(BigDecimal value) {
        return value == null ? null : value.setScale(2, RoundingMode.HALF_UP);
    }

    private String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
