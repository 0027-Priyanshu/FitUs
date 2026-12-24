package com.fitus.analytics;

import com.fitus.analytics.AnalyticsDtos.ExerciseStrengthResponse;
import com.fitus.analytics.AnalyticsDtos.PersonalRecordItem;
import com.fitus.analytics.AnalyticsDtos.StrengthExerciseOption;
import com.fitus.analytics.AnalyticsDtos.StrengthSessionPoint;
import com.fitus.analytics.DateRangeResolver.ResolvedRange;
import com.fitus.common.ApiException;
import com.fitus.common.PageResponse;
import com.fitus.exercise.Exercise;
import com.fitus.exercise.ExerciseRepository;
import com.fitus.profile.UserProfileRepository;
import com.fitus.security.CurrentUser;
import com.fitus.workout.WorkoutSetRepository;
import com.fitus.workout.WorkoutSetRepository.EligibleCompletedSetRow;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class StrengthAnalyticsService {

    private final WorkoutSetRepository setRepository;
    private final ExerciseRepository exerciseRepository;
    private final UserProfileRepository profileRepository;
    private final Clock clock;

    public StrengthAnalyticsService(
            WorkoutSetRepository setRepository,
            ExerciseRepository exerciseRepository,
            UserProfileRepository profileRepository,
            Clock clock
    ) {
        this.setRepository = setRepository;
        this.exerciseRepository = exerciseRepository;
        this.profileRepository = profileRepository;
        this.clock = clock;
    }

    /**
     * Epley estimated 1RM formula: weightKg * (1 + reps / 30.0)
     * Valid strictly for completed non-warmup sets with weight > 0 and 1 <= reps <= 12.
     */
    public static BigDecimal calculateEpley1Rm(BigDecimal weightKg, Short reps) {
        if (weightKg == null || reps == null || weightKg.compareTo(BigDecimal.ZERO) <= 0 || reps < 1 || reps > 12) {
            return null;
        }
        if (reps == 1) {
            return weightKg.setScale(2, RoundingMode.HALF_UP);
        }
        BigDecimal factor = BigDecimal.ONE.add(
                BigDecimal.valueOf(reps).divide(BigDecimal.valueOf(30), 6, RoundingMode.HALF_UP));
        return weightKg.multiply(factor).setScale(2, RoundingMode.HALF_UP);
    }

    private static final LocalDate MIN_DATE = LocalDate.of(1970, 1, 1);

    @Transactional(readOnly = true)
    public List<StrengthExerciseOption> listEligibleExercises() {
        UUID userId = CurrentUser.requireUserId();
        LocalDate today = LocalDate.now(clock);
        List<EligibleCompletedSetRow> rows = setRepository.findEligibleCompletedSetsForUser(userId, MIN_DATE, today);
        if (rows.isEmpty()) return List.of();

        Map<UUID, List<EligibleCompletedSetRow>> byEx = new LinkedHashMap<>();
        for (EligibleCompletedSetRow r : rows) {
            if (r.getExerciseId() == null) continue;
            byEx.computeIfAbsent(r.getExerciseId(), k -> new ArrayList<>()).add(r);
        }

        Map<UUID, Exercise> exerciseMeta = new HashMap<>();
        for (Exercise ex : exerciseRepository.findAllById(byEx.keySet())) {
            exerciseMeta.put(ex.getId(), ex);
        }

        List<StrengthExerciseOption> options = new ArrayList<>();
        for (Map.Entry<UUID, List<EligibleCompletedSetRow>> entry : byEx.entrySet()) {
            List<EligibleCompletedSetRow> list = entry.getValue();
            Exercise ex = exerciseMeta.get(entry.getKey());
            String trackingType = ex != null ? ex.getTrackingType() : "WEIGHT_REPS";
            String name = list.get(list.size() - 1).getExerciseName();
            LocalDate lastDate = list.get(list.size() - 1).getLocalDate();
            options.add(new StrengthExerciseOption(
                    entry.getKey(),
                    name,
                    trackingType,
                    "BODYWEIGHT_REPS".equals(trackingType),
                    list.size(),
                    lastDate
            ));
        }

        options.sort(Comparator.comparing(StrengthExerciseOption::lastPerformedDate).reversed()
                .thenComparing(StrengthExerciseOption::exerciseName));
        return options;
    }

    @Transactional(readOnly = true)
    public ExerciseStrengthResponse getExerciseProgression(
            UUID exerciseId,
            String periodParam,
            LocalDate fromParam,
            LocalDate toParam
    ) {
        UUID userId = CurrentUser.requireUserId();
        String timezone = profileRepository.findById(userId).map(p -> p.getTimezone()).orElse("UTC");
        ResolvedRange range = DateRangeResolver.resolve(periodParam, fromParam, toParam, timezone, clock);

        Exercise ex = exerciseRepository.findVisibleById(exerciseId, userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Exercise Not Found",
                        "Exercise could not be found.", "exercise-not-found"));

        LocalDate safeFrom = range.from() != null ? range.from() : MIN_DATE;
        LocalDate safeTo = range.to() != null ? range.to() : range.today();
        List<EligibleCompletedSetRow> rows = setRepository.findEligibleSetsForExercise(
                userId, exerciseId, safeFrom, safeTo);

        boolean isBodyweight = "BODYWEIGHT_REPS".equals(ex.getTrackingType());
        if (rows.isEmpty()) {
            return new ExerciseStrengthResponse(
                    ex.getId(), ex.getName(), ex.getTrackingType(), isBodyweight,
                    range.period(), range.from(), range.to(),
                    null, null, null, false, List.of(), List.of()
            );
        }

        // Group by sessionId preserving chronological order
        Map<UUID, List<EligibleCompletedSetRow>> bySession = new LinkedHashMap<>();
        for (EligibleCompletedSetRow r : rows) {
            bySession.computeIfAbsent(r.getSessionId(), k -> new ArrayList<>()).add(r);
        }

        List<StrengthSessionPoint> series = new ArrayList<>();
        BigDecimal overallBestWeight = null;
        Short overallBestReps = null;
        BigDecimal overallBest1Rm = null;

        PersonalRecordItem maxWeightPr = null;
        PersonalRecordItem best1RmPr = null;
        PersonalRecordItem maxVolPr = null;

        for (Map.Entry<UUID, List<EligibleCompletedSetRow>> entry : bySession.entrySet()) {
            UUID sessionId = entry.getKey();
            List<EligibleCompletedSetRow> sessionSets = entry.getValue();
            LocalDate date = sessionSets.get(0).getLocalDate();
            String snapshotName = sessionSets.get(0).getExerciseName();

            BigDecimal sessionBestWeight = null;
            Short sessionBestReps = null;
            BigDecimal sessionBest1Rm = null;
            BigDecimal sessionVol = BigDecimal.ZERO;

            for (EligibleCompletedSetRow s : sessionSets) {
                if (s.getReps() != null && (sessionBestReps == null || s.getReps() > sessionBestReps)) {
                    sessionBestReps = s.getReps();
                }
                if (s.getReps() != null && (overallBestReps == null || s.getReps() > overallBestReps)) {
                    overallBestReps = s.getReps();
                }
                if (!isBodyweight && s.getWeightKg() != null && s.getWeightKg().compareTo(BigDecimal.ZERO) > 0) {
                    if (sessionBestWeight == null || s.getWeightKg().compareTo(sessionBestWeight) > 0) {
                        sessionBestWeight = s.getWeightKg();
                    }
                    if (overallBestWeight == null || s.getWeightKg().compareTo(overallBestWeight) > 0) {
                        overallBestWeight = s.getWeightKg();
                    }
                    // Deterministic tie-break: earlier date wins on strict '>'
                    if (maxWeightPr == null || s.getWeightKg().compareTo(maxWeightPr.value()) > 0) {
                        maxWeightPr = new PersonalRecordItem(
                                ex.getId(), snapshotName, "MAX_WEIGHT",
                                s.getWeightKg().setScale(2, RoundingMode.HALF_UP), "kg",
                                s.getReps(), date, sessionId
                        );
                    }

                    BigDecimal e1rm = calculateEpley1Rm(s.getWeightKg(), s.getReps());
                    if (e1rm != null) {
                        if (sessionBest1Rm == null || e1rm.compareTo(sessionBest1Rm) > 0) {
                            sessionBest1Rm = e1rm;
                        }
                        if (overallBest1Rm == null || e1rm.compareTo(overallBest1Rm) > 0) {
                            overallBest1Rm = e1rm;
                        }
                        if (best1RmPr == null || e1rm.compareTo(best1RmPr.value()) > 0) {
                            best1RmPr = new PersonalRecordItem(
                                    ex.getId(), snapshotName, "EST_1RM",
                                    e1rm, "kg", s.getReps(), date, sessionId
                            );
                        }
                    }

                    if (s.getReps() != null && s.getReps() > 0) {
                        sessionVol = sessionVol.add(s.getWeightKg().multiply(BigDecimal.valueOf(s.getReps())));
                    }
                }
            }

            sessionVol = sessionVol.setScale(2, RoundingMode.HALF_UP);
            if (!isBodyweight && sessionVol.compareTo(BigDecimal.ZERO) > 0) {
                if (maxVolPr == null || sessionVol.compareTo(maxVolPr.value()) > 0) {
                    maxVolPr = new PersonalRecordItem(
                            ex.getId(), snapshotName, "MAX_SESSION_VOLUME",
                            sessionVol, "kg-vol", null, date, sessionId
                    );
                }
            }

            series.add(new StrengthSessionPoint(sessionId, date, sessionBestWeight, sessionBestReps, sessionBest1Rm, sessionVol));
        }

        List<PersonalRecordItem> prs = new ArrayList<>();
        if (maxWeightPr != null) prs.add(maxWeightPr);
        if (best1RmPr != null) prs.add(best1RmPr);
        if (maxVolPr != null) prs.add(maxVolPr);

        return new ExerciseStrengthResponse(
                ex.getId(), ex.getName(), ex.getTrackingType(), isBodyweight,
                range.period(), range.from(), range.to(),
                overallBestWeight != null ? overallBestWeight.setScale(2, RoundingMode.HALF_UP) : null,
                overallBestReps,
                overallBest1Rm,
                series.size() >= 2,
                series,
                prs
        );
    }

    @Transactional(readOnly = true)
    public PageResponse<PersonalRecordItem> getPersonalRecords(LocalDate from, LocalDate to, int page, int size) {
        UUID userId = CurrentUser.requireUserId();
        List<PersonalRecordItem> allPrs = computeAllPersonalRecords(userId, from, to);

        int safePage = Math.max(0, page);
        int safeSize = Math.min(50, Math.max(1, size));
        int start = Math.min(safePage * safeSize, allPrs.size());
        int end = Math.min(start + safeSize, allPrs.size());
        int totalPages = allPrs.isEmpty() ? 0 : (int) Math.ceil((double) allPrs.size() / safeSize);

        return new PageResponse<>(allPrs.subList(start, end), safePage, safeSize, allPrs.size(), totalPages);
    }

    @Transactional(readOnly = true)
    public int countPersonalRecordsForUser(UUID userId) {
        return computeAllPersonalRecords(userId, null, null).size();
    }

    List<PersonalRecordItem> computeAllPersonalRecords(UUID userId, LocalDate from, LocalDate to) {
        LocalDate safeFrom = from != null ? from : MIN_DATE;
        LocalDate safeTo = to != null ? to : LocalDate.now(clock);
        List<EligibleCompletedSetRow> rows = setRepository.findEligibleCompletedSetsForUser(userId, safeFrom, safeTo);
        if (rows.isEmpty()) return List.of();

        Map<UUID, Map<UUID, List<EligibleCompletedSetRow>>> byExSession = new LinkedHashMap<>();
        for (EligibleCompletedSetRow r : rows) {
            if (r.getExerciseId() == null) continue;
            byExSession
                    .computeIfAbsent(r.getExerciseId(), k -> new LinkedHashMap<>())
                    .computeIfAbsent(r.getSessionId(), k -> new ArrayList<>())
                    .add(r);
        }

        List<PersonalRecordItem> results = new ArrayList<>();
        for (Map.Entry<UUID, Map<UUID, List<EligibleCompletedSetRow>>> exEntry : byExSession.entrySet()) {
            UUID exId = exEntry.getKey();
            PersonalRecordItem maxWeight = null;
            PersonalRecordItem max1Rm = null;
            PersonalRecordItem maxVol = null;

            for (Map.Entry<UUID, List<EligibleCompletedSetRow>> sessEntry : exEntry.getValue().entrySet()) {
                UUID sessionId = sessEntry.getKey();
                List<EligibleCompletedSetRow> sets = sessEntry.getValue();
                LocalDate date = sets.get(0).getLocalDate();
                String name = sets.get(0).getExerciseName();
                BigDecimal vol = BigDecimal.ZERO;

                for (EligibleCompletedSetRow s : sets) {
                    if (s.getWeightKg() == null || s.getWeightKg().compareTo(BigDecimal.ZERO) <= 0) continue;
                    if (maxWeight == null || s.getWeightKg().compareTo(maxWeight.value()) > 0) {
                        maxWeight = new PersonalRecordItem(exId, name, "MAX_WEIGHT",
                                s.getWeightKg().setScale(2, RoundingMode.HALF_UP), "kg", s.getReps(), date, sessionId);
                    }
                    BigDecimal e1rm = calculateEpley1Rm(s.getWeightKg(), s.getReps());
                    if (e1rm != null && (max1Rm == null || e1rm.compareTo(max1Rm.value()) > 0)) {
                        max1Rm = new PersonalRecordItem(exId, name, "EST_1RM",
                                e1rm, "kg", s.getReps(), date, sessionId);
                    }
                    if (s.getReps() != null && s.getReps() > 0) {
                        vol = vol.add(s.getWeightKg().multiply(BigDecimal.valueOf(s.getReps())));
                    }
                }
                vol = vol.setScale(2, RoundingMode.HALF_UP);
                if (vol.compareTo(BigDecimal.ZERO) > 0 && (maxVol == null || vol.compareTo(maxVol.value()) > 0)) {
                    maxVol = new PersonalRecordItem(exId, name, "MAX_SESSION_VOLUME",
                            vol, "kg-vol", null, date, sessionId);
                }
            }

            if (maxWeight != null) results.add(maxWeight);
            if (max1Rm != null) results.add(max1Rm);
            if (maxVol != null) results.add(maxVol);
        }

        results.sort(Comparator.comparing(PersonalRecordItem::achievedDate).reversed()
                .thenComparing(PersonalRecordItem::exerciseName)
                .thenComparing(PersonalRecordItem::recordType));
        return results;
    }
}
