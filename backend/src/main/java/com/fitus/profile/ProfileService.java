package com.fitus.profile;

import com.fitus.common.ApiException;
import com.fitus.common.AuditLogService;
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
public class ProfileService {

    private static final BigDecimal LB_TO_KG_FACTOR = new BigDecimal("0.45359237");
    private static final BigDecimal MIN_WEIGHT_KG = new BigDecimal("25.00");
    private static final BigDecimal MAX_WEIGHT_KG = new BigDecimal("300.00");

    private final UserProfileRepository profileRepository;
    private final WeightHistoryRepository weightHistoryRepository;
    private final AuditLogService auditLogService;
    private final Clock clock;

    public ProfileService(
            UserProfileRepository profileRepository,
            WeightHistoryRepository weightHistoryRepository,
            AuditLogService auditLogService,
            Clock clock
    ) {
        this.profileRepository = profileRepository;
        this.weightHistoryRepository = weightHistoryRepository;
        this.auditLogService = auditLogService;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public ProfileResponse getMyProfile() {
        UUID userId = CurrentUser.requireUserId();
        return ProfileResponse.from(findProfileOrThrow(userId));
    }

    @Transactional
    public ProfileResponse updateMyProfile(UpdateProfileRequest request) {
        UUID userId = CurrentUser.requireUserId();
        UserProfile profile = findProfileOrThrow(userId);
        Instant now = clock.instant();

        String validatedTimezone = null;
        if (request.timezone() != null && !request.timezone().isBlank()) {
            validatedTimezone = validateTimezone(request.timezone()).getId();
        }

        String displayName = trimToNull(request.displayName());
        String avatarUrl = trimToNull(request.avatarUrl());
        String gender = trimToNull(request.gender());
        String workoutEnvironment = trimToNull(request.workoutEnvironment());
        BigDecimal heightCm = scaleMeasurement(request.heightCm(), 2);
        BigDecimal currentWeightKg = scaleMeasurement(request.currentWeightKg(), 2);
        if (currentWeightKg != null) {
            validateWeightRangeKg(currentWeightKg);
        }

        boolean wasOnboardingIncomplete = profile.getOnboardingCompletedAt() == null;

        profile.update(
                displayName,
                avatarUrl,
                request.dateOfBirth(),
                gender,
                heightCm,
                currentWeightKg,
                request.activityLevel(),
                request.experienceLevel(),
                workoutEnvironment,
                request.preferredUnitSystem(),
                validatedTimezone,
                request.themePreference(),
                request.weeklyWorkoutTarget(),
                null,
                request.markOnboardingComplete(),
                now
        );

        UserProfile saved = profileRepository.save(profile);

        Map<String, Object> metadata = new LinkedHashMap<>();
        if (displayName != null) metadata.put("displayNameUpdated", true);
        if (heightCm != null) metadata.put("heightCm", heightCm);
        if (currentWeightKg != null) metadata.put("currentWeightKg", currentWeightKg);
        if (validatedTimezone != null) metadata.put("timezone", validatedTimezone);
        if (request.preferredUnitSystem() != null) metadata.put("preferredUnitSystem", request.preferredUnitSystem());
        if (request.weeklyWorkoutTarget() != null) metadata.put("weeklyWorkoutTarget", request.weeklyWorkoutTarget());
        if (wasOnboardingIncomplete && saved.getOnboardingCompletedAt() != null) {
            metadata.put("onboardingCompleted", true);
        }

        auditLogService.record(userId, "PROFILE_UPDATED", "user_profiles", userId, metadata);
        return ProfileResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public List<WeightHistoryResponse> getMyWeightHistory() {
        UUID userId = CurrentUser.requireUserId();
        return weightHistoryRepository.findByUserIdOrderByRecordedDateDescRecordedAtDesc(userId).stream()
                .map(WeightHistoryResponse::from)
                .toList();
    }

    @Transactional
    public WeightHistoryResponse recordWeightEntry(CreateWeightEntryRequest request) {
        UUID userId = CurrentUser.requireUserId();
        UserProfile profile = findProfileOrThrow(userId);
        Instant now = clock.instant();

        ZoneId userZone = resolveUserZone(profile.getTimezone());
        LocalDate todayInUserZone = LocalDate.now(clock.withZone(userZone));
        if (request.recordedDate().isAfter(todayInUserZone)) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid Measurement Date",
                    "Recorded date cannot be in the future for your timezone.",
                    "invalid-recorded-date"
            );
        }

        String unit = request.unit() != null ? request.unit() : "KG";
        BigDecimal weightKg = toCanonicalKg(request.weight(), unit);
        validateWeightRangeKg(weightKg);

        BigDecimal bodyFatPct = scaleMeasurement(request.bodyFatPct(), 1);
        String source = request.source() != null ? request.source() : "MANUAL";
        String notes = trimToNull(request.notes());

        WeightHistory entry = new WeightHistory(
                UUID.randomUUID(),
                userId,
                weightKg,
                bodyFatPct,
                request.recordedDate(),
                source,
                notes,
                now
        );
        WeightHistory saved = weightHistoryRepository.save(entry);

        if (!request.recordedDate().isBefore(todayInUserZone) || profile.getCurrentWeightKg() == null) {
            profile.setCurrentWeightKg(weightKg, now);
            profileRepository.save(profile);
        }

        Map<String, Object> metadata = new LinkedHashMap<>();
        metadata.put("weightKg", weightKg);
        metadata.put("inputUnit", unit);
        metadata.put("recordedDate", request.recordedDate().toString());
        metadata.put("source", source);
        auditLogService.record(userId, "WEIGHT_LOGGED", "weight_history", saved.getId(), metadata);

        return WeightHistoryResponse.from(saved);
    }

    private UserProfile findProfileOrThrow(UUID userId) {
        return profileRepository.findById(userId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND,
                        "Profile Not Found",
                        "User profile could not be found.",
                        "profile-not-found"
                ));
    }

    private ZoneId validateTimezone(String rawTimezone) {
        try {
            return ZoneId.of(rawTimezone.trim());
        } catch (DateTimeException ex) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid Timezone",
                    "Timezone must be a valid IANA timezone identifier.",
                    "invalid-timezone"
            );
        }
    }

    private ZoneId resolveUserZone(String timezone) {
        if (timezone == null || timezone.isBlank()) {
            return ZoneId.of("UTC");
        }
        try {
            return ZoneId.of(timezone);
        } catch (DateTimeException ex) {
            return ZoneId.of("UTC");
        }
    }

    private BigDecimal toCanonicalKg(BigDecimal value, String unit) {
        if ("LB".equals(unit)) {
            return value.multiply(LB_TO_KG_FACTOR).setScale(2, RoundingMode.HALF_UP);
        }
        return value.setScale(2, RoundingMode.HALF_UP);
    }

    private void validateWeightRangeKg(BigDecimal weightKg) {
        if (weightKg.compareTo(MIN_WEIGHT_KG) < 0 || weightKg.compareTo(MAX_WEIGHT_KG) > 0) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid Weight Range",
                    "Weight must be between 25.00 kg and 300.00 kg.",
                    "invalid-weight-range"
            );
        }
    }

    private BigDecimal scaleMeasurement(BigDecimal value, int scale) {
        return value == null ? null : value.setScale(scale, RoundingMode.HALF_UP);
    }

    private String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
