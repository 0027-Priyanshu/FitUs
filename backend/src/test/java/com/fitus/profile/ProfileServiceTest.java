package com.fitus.profile;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fitus.common.ApiException;
import com.fitus.common.AuditLogService;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

class ProfileServiceTest {

    private static final Instant NOW = Instant.parse("2026-12-23T12:00:00Z");

    private UUID userId;
    private UserProfileRepository profileRepository;
    private WeightHistoryRepository weightHistoryRepository;
    private AuditLogService auditLogService;
    private ProfileService profileService;

    @BeforeEach
    void setUp() {
        userId = UUID.randomUUID();
        Jwt jwt = Jwt.withTokenValue("test")
                .header("alg", "HS256")
                .subject(userId.toString())
                .build();
        SecurityContextHolder.getContext().setAuthentication(new JwtAuthenticationToken(jwt));

        profileRepository = mock(UserProfileRepository.class);
        weightHistoryRepository = mock(WeightHistoryRepository.class);
        auditLogService = mock(AuditLogService.class);
        profileService = new ProfileService(
                profileRepository,
                weightHistoryRepository,
                auditLogService,
                Clock.fixed(NOW, ZoneOffset.UTC)
        );
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void getMyProfile_returnsAuthenticatedUserProfile() {
        UserProfile profile = new UserProfile(userId, "Aarav", NOW);
        when(profileRepository.findById(userId)).thenReturn(Optional.of(profile));

        ProfileResponse res = profileService.getMyProfile();

        assertThat(res.userId()).isEqualTo(userId);
        assertThat(res.displayName()).isEqualTo("Aarav");
    }

    @Test
    void updateMyProfile_rejectsInvalidTimezone() {
        UserProfile profile = new UserProfile(userId, "Aarav", NOW);
        when(profileRepository.findById(userId)).thenReturn(Optional.of(profile));

        UpdateProfileRequest req = new UpdateProfileRequest(
                null, null, null, null, null, null, null, null, null, null,
                "Not/A_Zone", null, null, null);

        assertThatThrownBy(() -> profileService.updateMyProfile(req))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void updateMyProfile_updatesMeasurementsAndCompletesOnboarding() {
        UserProfile profile = new UserProfile(userId, "Aarav", NOW);
        when(profileRepository.findById(userId)).thenReturn(Optional.of(profile));
        when(profileRepository.save(any(UserProfile.class))).thenAnswer(inv -> inv.getArgument(0));

        UpdateProfileRequest req = new UpdateProfileRequest(
                "Aarav Sharma", null, null, null,
                new BigDecimal("178.4"), new BigDecimal("74.6"),
                "MODERATE", "INTERMEDIATE", "Commercial Gym",
                "METRIC", "Asia/Kolkata", "DARK", (short) 5, true);

        ProfileResponse res = profileService.updateMyProfile(req);

        assertThat(res.displayName()).isEqualTo("Aarav Sharma");
        assertThat(res.timezone()).isEqualTo("Asia/Kolkata");
        assertThat(res.weeklyWorkoutTarget()).isEqualTo((short) 5);
        assertThat(res.onboardingCompletedAt()).isEqualTo(NOW);
        verify(auditLogService).record(eq(userId), eq("PROFILE_UPDATED"), eq("user_profiles"), eq(userId), any());
    }

    @Test
    void recordWeightEntry_convertsLbToCanonicalKgAndUpdatesCurrentWeight() {
        UserProfile profile = new UserProfile(userId, "Aarav", NOW);
        when(profileRepository.findById(userId)).thenReturn(Optional.of(profile));
        when(weightHistoryRepository.save(any(WeightHistory.class))).thenAnswer(inv -> inv.getArgument(0));

        CreateWeightEntryRequest req = new CreateWeightEntryRequest(
                new BigDecimal("165.00"), "LB", new BigDecimal("15.2"),
                LocalDate.of(2026, 12, 23), "MANUAL", "Morning weigh-in");

        WeightHistoryResponse res = profileService.recordWeightEntry(req);

        assertThat(res.weightKg()).isEqualByComparingTo("74.84");
        assertThat(profile.getCurrentWeightKg()).isEqualByComparingTo("74.84");
        verify(profileRepository).save(profile);
        verify(auditLogService).record(eq(userId), eq("WEIGHT_LOGGED"), eq("weight_history"), any(UUID.class), any());
    }

    @Test
    void recordWeightEntry_rejectsConvertedWeightOutOfCanonicalRange() {
        UserProfile profile = new UserProfile(userId, "Aarav", NOW);
        when(profileRepository.findById(userId)).thenReturn(Optional.of(profile));

        CreateWeightEntryRequest req = new CreateWeightEntryRequest(
                new BigDecimal("40.00"), "LB", null, LocalDate.of(2026, 12, 23), "MANUAL", null);

        assertThatThrownBy(() -> profileService.recordWeightEntry(req))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void recordWeightEntry_rejectsFutureDateInUserTimezone() {
        UserProfile profile = new UserProfile(userId, "Aarav", NOW);
        when(profileRepository.findById(userId)).thenReturn(Optional.of(profile));

        CreateWeightEntryRequest req = new CreateWeightEntryRequest(
                new BigDecimal("74.00"), "KG", null, LocalDate.of(2026, 12, 24), "MANUAL", null);

        assertThatThrownBy(() -> profileService.recordWeightEntry(req))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void getMyWeightHistory_returnsOnlyAuthenticatedUsersEntries() {
        WeightHistory h1 = new WeightHistory(
                UUID.randomUUID(), userId, new BigDecimal("74.60"), null,
                LocalDate.of(2026, 12, 23), "MANUAL", null, NOW);
        when(weightHistoryRepository.findByUserIdOrderByRecordedDateDescRecordedAtDesc(userId))
                .thenReturn(List.of(h1));

        List<WeightHistoryResponse> list = profileService.getMyWeightHistory();

        assertThat(list).hasSize(1);
        assertThat(list.get(0).weightKg()).isEqualByComparingTo("74.60");
    }
}
