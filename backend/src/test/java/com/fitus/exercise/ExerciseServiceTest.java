package com.fitus.exercise;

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
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

class ExerciseServiceTest {

    private static final Instant NOW = Instant.parse("2026-12-24T12:00:00Z");

    private UUID userId;
    private ExerciseRepository exerciseRepository;
    private MuscleGroupRepository muscleGroupRepository;
    private ExerciseMuscleGroupRepository emgRepository;
    private AuditLogService auditLogService;
    private ExerciseService exerciseService;

    @BeforeEach
    void setUp() {
        userId = UUID.randomUUID();
        Jwt jwt = Jwt.withTokenValue("test").header("alg", "HS256").subject(userId.toString()).build();
        SecurityContextHolder.getContext().setAuthentication(new JwtAuthenticationToken(jwt));

        exerciseRepository = mock(ExerciseRepository.class);
        muscleGroupRepository = mock(MuscleGroupRepository.class);
        emgRepository = mock(ExerciseMuscleGroupRepository.class);
        auditLogService = mock(AuditLogService.class);

        exerciseService = new ExerciseService(
                exerciseRepository,
                muscleGroupRepository,
                emgRepository,
                auditLogService,
                Clock.fixed(NOW, ZoneOffset.UTC)
        );
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void createCustomExercise_persistsPrivateOwnedExerciseWithMuscles() {
        MuscleGroup chest = new MuscleGroup(UUID.randomUUID(), "chest", "Chest", "UPPER");
        when(muscleGroupRepository.findBySlugIn(any())).thenReturn(List.of(chest));
        when(muscleGroupRepository.findAll()).thenReturn(List.of(chest));
        when(exerciseRepository.save(any(Exercise.class))).thenAnswer(inv -> inv.getArgument(0));
        when(emgRepository.findByIdExerciseIdIn(any())).thenReturn(List.of());

        ExerciseDtos.CreateExerciseRequest req = new ExerciseDtos.CreateExerciseRequest(
                "Custom Tempo Press", "Slow tempo", "Lower 3s", "Stay tight",
                "STRENGTH", "DUMBBELL", "INTERMEDIATE", "Horizontal Push",
                "WEIGHT_REPS", new BigDecimal("5.25"), null, List.of("chest"), List.of());

        ExerciseDtos.ExerciseDetailResponse res = exerciseService.createCustomExercise(req);

        assertThat(res.isSystem()).isFalse();
        assertThat(res.name()).isEqualTo("Custom Tempo Press");
        assertThat(res.source()).isEqualTo("USER_CREATED");
        verify(emgRepository).saveAll(any());
        verify(auditLogService).record(eq(userId), eq("EXERCISE_CREATED"), eq("exercises"), eq(res.id()), any());
    }

    @Test
    void createCustomExercise_rejectsUnknownMuscleSlug() {
        when(exerciseRepository.save(any(Exercise.class))).thenAnswer(inv -> inv.getArgument(0));
        when(muscleGroupRepository.findBySlugIn(any())).thenReturn(List.of());

        ExerciseDtos.CreateExerciseRequest req = new ExerciseDtos.CreateExerciseRequest(
                "Bad Muscle Ex", null, null, null,
                "STRENGTH", "DUMBBELL", "BEGINNER", null,
                "WEIGHT_REPS", null, null, List.of("nonexistent"), List.of());

        assertThatThrownBy(() -> exerciseService.createCustomExercise(req))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void updateCustomExercise_blocksSystemExerciseWith403() {
        UUID exId = UUID.randomUUID();
        Exercise systemEx = mock(Exercise.class);
        when(systemEx.isSystem()).thenReturn(true);
        when(exerciseRepository.findByIdAndDeletedAtIsNull(exId)).thenReturn(Optional.of(systemEx));

        ExerciseDtos.UpdateExerciseRequest req = new ExerciseDtos.UpdateExerciseRequest(
                "Hacked", null, null, null, null, null, null, null, null, null, null, null, null);

        assertThatThrownBy(() -> exerciseService.updateCustomExercise(exId, req))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    void archiveCustomExercise_blocksOtherUsersExerciseWith404() {
        UUID exId = UUID.randomUUID();
        Exercise otherUserEx = new Exercise(
                exId, "Other Ex", null, null, null,
                "STRENGTH", "BARBELL", "BEGINNER", null, "WEIGHT_REPS",
                null, null, UUID.randomUUID(), NOW);
        when(exerciseRepository.findByIdAndDeletedAtIsNull(exId)).thenReturn(Optional.of(otherUserEx));

        assertThatThrownBy(() -> exerciseService.archiveCustomExercise(exId))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void archiveCustomExercise_softDeletesOwnedExercise() {
        UUID exId = UUID.randomUUID();
        Exercise ownEx = new Exercise(
                exId, "My Ex", null, null, null,
                "STRENGTH", "DUMBBELL", "BEGINNER", null, "WEIGHT_REPS",
                null, null, userId, NOW);
        when(exerciseRepository.findByIdAndDeletedAtIsNull(exId)).thenReturn(Optional.of(ownEx));

        exerciseService.archiveCustomExercise(exId);

        assertThat(ownEx.getDeletedAt()).isEqualTo(NOW);
        verify(exerciseRepository).save(ownEx);
        verify(auditLogService).record(eq(userId), eq("EXERCISE_ARCHIVED"), eq("exercises"), eq(exId), any());
    }

    @Test
    void searchExercises_normalizesFiltersAndCapsPageSize() {
        when(exerciseRepository.searchVisible(
                eq(userId), eq("%bench%"), eq("chest"), eq("STRENGTH"), eq("BARBELL"), eq("INTERMEDIATE"),
                eq(PageRequest.of(0, 100))))
                .thenReturn(new PageImpl<>(List.of(), PageRequest.of(0, 100), 0));

        ExerciseDtos.PageResponse<ExerciseDtos.ExerciseSummaryResponse> page =
                exerciseService.searchExercises("  Bench ", "Chest", "strength", "barbell", "intermediate", -1, 500);

        assertThat(page.page()).isZero();
        assertThat(page.size()).isEqualTo(100);
        assertThat(page.items()).isEmpty();
    }
}
