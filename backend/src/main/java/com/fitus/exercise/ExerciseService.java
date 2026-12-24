package com.fitus.exercise;

import com.fitus.common.ApiException;
import com.fitus.common.AuditLogService;
import com.fitus.exercise.ExerciseDtos.CreateExerciseRequest;
import com.fitus.exercise.ExerciseDtos.ExerciseDetailResponse;
import com.fitus.exercise.ExerciseDtos.ExerciseSummaryResponse;
import com.fitus.exercise.ExerciseDtos.MuscleGroupResponse;
import com.fitus.exercise.ExerciseDtos.PageResponse;
import com.fitus.exercise.ExerciseDtos.UpdateExerciseRequest;
import com.fitus.security.CurrentUser;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ExerciseService {

    private final ExerciseRepository exerciseRepository;
    private final MuscleGroupRepository muscleGroupRepository;
    private final ExerciseMuscleGroupRepository emgRepository;
    private final AuditLogService auditLogService;
    private final Clock clock;

    public ExerciseService(
            ExerciseRepository exerciseRepository,
            MuscleGroupRepository muscleGroupRepository,
            ExerciseMuscleGroupRepository emgRepository,
            AuditLogService auditLogService,
            Clock clock
    ) {
        this.exerciseRepository = exerciseRepository;
        this.muscleGroupRepository = muscleGroupRepository;
        this.emgRepository = emgRepository;
        this.auditLogService = auditLogService;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<MuscleGroupResponse> listMuscleGroups() {
        return muscleGroupRepository.findAllByOrderByBodyRegionAscNameAsc().stream()
                .map(MuscleGroupResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public PageResponse<ExerciseSummaryResponse> searchExercises(
            String q,
            String muscle,
            String category,
            String equipment,
            String difficulty,
            int page,
            int size
    ) {
        UUID userId = CurrentUser.requireUserId();
        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, size), 100);

        String qPattern = (q != null && !q.isBlank())
                ? "%" + q.trim().toLowerCase(Locale.ROOT) + "%"
                : null;
        String muscleSlug = normalizeLower(muscle);
        String cat = normalizeUpper(category);
        String eq = normalizeUpper(equipment);
        String diff = normalizeUpper(difficulty);

        Page<Exercise> results = exerciseRepository.searchVisible(
                userId, qPattern, muscleSlug, cat, eq, diff, PageRequest.of(safePage, safeSize));

        Map<UUID, MuscleSplit> muscleMap = loadMusclesBatch(
                results.getContent().stream().map(Exercise::getId).toList());

        List<ExerciseSummaryResponse> items = results.getContent().stream()
                .map(ex -> {
                    MuscleSplit split = muscleMap.getOrDefault(ex.getId(), MuscleSplit.EMPTY);
                    return new ExerciseSummaryResponse(
                            ex.getId(),
                            ex.getSlug(),
                            ex.getName(),
                            ex.getCategory(),
                            ex.getEquipment(),
                            ex.getDifficulty(),
                            ex.getMovementPattern(),
                            ex.getTrackingType(),
                            ex.getMetValue(),
                            ex.isSystem(),
                            split.primary(),
                            split.secondary()
                    );
                })
                .toList();

        return new PageResponse<>(
                items,
                results.getNumber(),
                results.getSize(),
                results.getTotalElements(),
                results.getTotalPages()
        );
    }

    @Transactional(readOnly = true)
    public ExerciseDetailResponse getExercise(UUID id) {
        UUID userId = CurrentUser.requireUserId();
        Exercise ex = exerciseRepository.findVisibleById(id, userId)
                .orElseThrow(this::notFound);
        MuscleSplit split = loadMusclesBatch(List.of(ex.getId())).getOrDefault(ex.getId(), MuscleSplit.EMPTY);
        return toDetail(ex, split);
    }

    @Transactional
    public ExerciseDetailResponse createCustomExercise(CreateExerciseRequest request) {
        UUID userId = CurrentUser.requireUserId();
        Instant now = clock.instant();
        UUID id = UUID.randomUUID();

        String tracking = request.trackingType() != null ? request.trackingType() : "WEIGHT_REPS";
        BigDecimal met = request.metValue() != null ? request.metValue().setScale(2, RoundingMode.HALF_UP) : null;

        Exercise ex = new Exercise(
                id,
                request.name().trim(),
                trimToNull(request.description()),
                trimToNull(request.instructions()),
                trimToNull(request.tips()),
                request.category(),
                request.equipment(),
                request.difficulty(),
                trimToNull(request.movementPattern()),
                tracking,
                met,
                trimToNull(request.mediaUrl()),
                userId,
                now
        );

        Exercise saved = exerciseRepository.save(ex);
        replaceMuscles(saved.getId(), request.primaryMuscles(), request.secondaryMuscles());
        auditLogService.record(userId, "EXERCISE_CREATED", "exercises", saved.getId(), Map.of("name", saved.getName()));

        MuscleSplit split = loadMusclesBatch(List.of(saved.getId())).getOrDefault(saved.getId(), MuscleSplit.EMPTY);
        return toDetail(saved, split);
    }

    @Transactional
    public ExerciseDetailResponse updateCustomExercise(UUID id, UpdateExerciseRequest request) {
        UUID userId = CurrentUser.requireUserId();
        Exercise ex = requireMutableCustomExercise(id, userId);
        Instant now = clock.instant();

        BigDecimal met = request.metValue() != null ? request.metValue().setScale(2, RoundingMode.HALF_UP) : null;
        ex.updateCustom(
                trimToNull(request.name()),
                trimToNull(request.description()),
                trimToNull(request.instructions()),
                trimToNull(request.tips()),
                request.category(),
                request.equipment(),
                request.difficulty(),
                trimToNull(request.movementPattern()),
                request.trackingType(),
                met,
                trimToNull(request.mediaUrl()),
                now
        );

        Exercise saved = exerciseRepository.save(ex);
        if (request.primaryMuscles() != null || request.secondaryMuscles() != null) {
            emgRepository.deleteByExerciseId(saved.getId());
            replaceMuscles(saved.getId(), request.primaryMuscles(), request.secondaryMuscles());
        }

        auditLogService.record(userId, "EXERCISE_UPDATED", "exercises", saved.getId(), Map.of("name", saved.getName()));
        MuscleSplit split = loadMusclesBatch(List.of(saved.getId())).getOrDefault(saved.getId(), MuscleSplit.EMPTY);
        return toDetail(saved, split);
    }

    @Transactional
    public void archiveCustomExercise(UUID id) {
        UUID userId = CurrentUser.requireUserId();
        Exercise ex = requireMutableCustomExercise(id, userId);
        ex.archive(clock.instant());
        exerciseRepository.save(ex);
        auditLogService.record(userId, "EXERCISE_ARCHIVED", "exercises", ex.getId(), Map.of("name", ex.getName()));
    }

    private Exercise requireMutableCustomExercise(UUID id, UUID userId) {
        Exercise ex = exerciseRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(this::notFound);
        if (ex.isSystem()) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "System Exercise Immutable",
                    "System exercises cannot be modified or deleted.",
                    "system-exercise-immutable"
            );
        }
        if (!userId.equals(ex.getCreatedByUserId())) {
            throw notFound();
        }
        return ex;
    }

    private void replaceMuscles(UUID exerciseId, List<String> primarySlugs, List<String> secondarySlugs) {
        Set<String> primary = cleanSlugs(primarySlugs);
        Set<String> secondary = cleanSlugs(secondarySlugs);
        secondary.removeAll(primary);

        Set<String> all = new HashSet<>(primary);
        all.addAll(secondary);
        if (all.isEmpty()) {
            return;
        }

        Map<String, MuscleGroup> bySlug = new HashMap<>();
        for (MuscleGroup mg : muscleGroupRepository.findBySlugIn(all)) {
            bySlug.put(mg.getSlug().toLowerCase(Locale.ROOT), mg);
        }

        List<ExerciseMuscleGroup> links = new ArrayList<>();
        for (String slug : primary) {
            MuscleGroup mg = bySlug.get(slug);
            if (mg == null) throw invalidMuscle(slug);
            links.add(new ExerciseMuscleGroup(exerciseId, mg.getId(), "PRIMARY"));
        }
        for (String slug : secondary) {
            MuscleGroup mg = bySlug.get(slug);
            if (mg == null) throw invalidMuscle(slug);
            links.add(new ExerciseMuscleGroup(exerciseId, mg.getId(), "SECONDARY"));
        }
        emgRepository.saveAll(links);
    }

    private Map<UUID, MuscleSplit> loadMusclesBatch(List<UUID> exerciseIds) {
        if (exerciseIds.isEmpty()) {
            return Map.of();
        }
        Map<UUID, MuscleGroup> allMuscles = new HashMap<>();
        for (MuscleGroup mg : muscleGroupRepository.findAll()) {
            allMuscles.put(mg.getId(), mg);
        }

        Map<UUID, List<String>> primaries = new HashMap<>();
        Map<UUID, List<String>> secondaries = new HashMap<>();
        for (ExerciseMuscleGroup link : emgRepository.findByIdExerciseIdIn(exerciseIds)) {
            MuscleGroup mg = allMuscles.get(link.getMuscleGroupId());
            if (mg == null) continue;
            if ("PRIMARY".equals(link.getRole())) {
                primaries.computeIfAbsent(link.getExerciseId(), k -> new ArrayList<>()).add(mg.getSlug());
            } else {
                secondaries.computeIfAbsent(link.getExerciseId(), k -> new ArrayList<>()).add(mg.getSlug());
            }
        }

        Map<UUID, MuscleSplit> result = new HashMap<>();
        for (UUID id : exerciseIds) {
            result.put(id, new MuscleSplit(
                    primaries.getOrDefault(id, List.of()),
                    secondaries.getOrDefault(id, List.of())
            ));
        }
        return result;
    }

    private ExerciseDetailResponse toDetail(Exercise ex, MuscleSplit split) {
        return new ExerciseDetailResponse(
                ex.getId(),
                ex.getSlug(),
                ex.getName(),
                ex.getDescription(),
                ex.getInstructions(),
                ex.getTips(),
                ex.getCategory(),
                ex.getEquipment(),
                ex.getDifficulty(),
                ex.getMovementPattern(),
                ex.getTrackingType(),
                ex.getMetValue(),
                ex.getMediaUrl(),
                ex.getSource(),
                ex.getLicenseNote(),
                ex.isSystem(),
                split.primary(),
                split.secondary(),
                ex.getCreatedAt(),
                ex.getUpdatedAt()
        );
    }

    private Set<String> cleanSlugs(List<String> slugs) {
        Set<String> out = new HashSet<>();
        if (slugs == null) return out;
        for (String s : slugs) {
            if (s != null && !s.isBlank()) {
                out.add(s.trim().toLowerCase(Locale.ROOT));
            }
        }
        return out;
    }

    private String normalizeLower(String val) {
        if (val == null || val.isBlank() || "all".equalsIgnoreCase(val.trim())) return null;
        return val.trim().toLowerCase(Locale.ROOT);
    }

    private String normalizeUpper(String val) {
        if (val == null || val.isBlank() || "all".equalsIgnoreCase(val.trim())) return null;
        return val.trim().toUpperCase(Locale.ROOT);
    }

    private String trimToNull(String val) {
        if (val == null) return null;
        String t = val.trim();
        return t.isEmpty() ? null : t;
    }

    private ApiException notFound() {
        return new ApiException(HttpStatus.NOT_FOUND, "Exercise Not Found", "Exercise could not be found.", "exercise-not-found");
    }

    private ApiException invalidMuscle(String slug) {
        return new ApiException(HttpStatus.BAD_REQUEST, "Invalid Muscle Group", "Unknown muscle group slug: " + slug, "invalid-muscle-group");
    }

    private record MuscleSplit(List<String> primary, List<String> secondary) {
        static final MuscleSplit EMPTY = new MuscleSplit(List.of(), List.of());
    }
}
