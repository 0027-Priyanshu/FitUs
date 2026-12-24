package com.fitus.analytics;

import com.fitus.analytics.AnalyticsDtos.AnalyticsOverviewResponse;
import com.fitus.analytics.AnalyticsDtos.MuscleAnalyticsResponse;
import com.fitus.analytics.AnalyticsDtos.MuscleContributionItem;
import com.fitus.analytics.AnalyticsDtos.WorkoutAnalyticsResponse;
import com.fitus.analytics.AnalyticsDtos.WorkoutBucketPoint;
import com.fitus.analytics.DateRangeResolver.ResolvedRange;
import com.fitus.exercise.ExerciseMuscleGroup;
import com.fitus.exercise.ExerciseMuscleGroupRepository;
import com.fitus.exercise.MuscleGroup;
import com.fitus.exercise.MuscleGroupRepository;
import com.fitus.profile.UserProfile;
import com.fitus.profile.UserProfileRepository;
import com.fitus.security.CurrentUser;
import com.fitus.workout.WorkoutSession;
import com.fitus.workout.WorkoutSessionRepository;
import com.fitus.workout.WorkoutSetRepository;
import com.fitus.workout.WorkoutSetRepository.EligibleCompletedSetRow;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class WorkoutAnalyticsService {

    private final WorkoutSessionRepository sessionRepository;
    private final WorkoutSetRepository setRepository;
    private final ExerciseMuscleGroupRepository emgRepository;
    private final MuscleGroupRepository muscleGroupRepository;
    private final UserProfileRepository profileRepository;
    private final StrengthAnalyticsService strengthAnalyticsService;
    private final Clock clock;

    public WorkoutAnalyticsService(
            WorkoutSessionRepository sessionRepository,
            WorkoutSetRepository setRepository,
            ExerciseMuscleGroupRepository emgRepository,
            MuscleGroupRepository muscleGroupRepository,
            UserProfileRepository profileRepository,
            StrengthAnalyticsService strengthAnalyticsService,
            Clock clock
    ) {
        this.sessionRepository = sessionRepository;
        this.setRepository = setRepository;
        this.emgRepository = emgRepository;
        this.muscleGroupRepository = muscleGroupRepository;
        this.profileRepository = profileRepository;
        this.strengthAnalyticsService = strengthAnalyticsService;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public AnalyticsOverviewResponse getOverview(String periodParam, LocalDate fromParam, LocalDate toParam) {
        UUID userId = CurrentUser.requireUserId();
        UserProfile profile = profileRepository.findById(userId).orElse(null);
        ResolvedRange range = DateRangeResolver.resolve(
                periodParam, fromParam, toParam, profile != null ? profile.getTimezone() : "UTC", clock);

        LocalDate safeFrom = range.from() != null ? range.from() : LocalDate.of(1970, 1, 1);
        List<WorkoutSession> sessions = sessionRepository.findCompletedInRange(userId, safeFrom, range.to());
        int totalDuration = sessions.stream().mapToInt(WorkoutSession::getDurationSeconds).sum();
        BigDecimal totalVolume = sessions.stream()
                .map(WorkoutSession::getTotalVolumeKg)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        int caloriesSum = 0;
        boolean anyCalories = false;
        for (WorkoutSession s : sessions) {
            if (s.getEstimatedCaloriesKcal() != null) {
                caloriesSum += s.getEstimatedCaloriesKcal();
                anyCalories = true;
            }
        }

        int prCount = strengthAnalyticsService.computeAllPersonalRecords(userId, range.from(), range.to()).size();
        StreakResult streak = computeDailyStreaks(
                sessionRepository.findDistinctCompletedDatesByUserId(userId), range.today());

        return new AnalyticsOverviewResponse(
                range.period(),
                range.from(),
                range.to(),
                sessions.size(),
                totalDuration,
                totalVolume,
                anyCalories ? caloriesSum : null,
                prCount,
                streak.current(),
                streak.longest()
        );
    }

    @Transactional(readOnly = true)
    public WorkoutAnalyticsResponse getWorkoutAnalytics(String periodParam, LocalDate fromParam, LocalDate toParam) {
        UUID userId = CurrentUser.requireUserId();
        UserProfile profile = profileRepository.findById(userId).orElse(null);
        int weeklyTarget = profile != null ? profile.getWeeklyWorkoutTarget() : 4;
        ResolvedRange range = DateRangeResolver.resolve(
                periodParam, fromParam, toParam, profile != null ? profile.getTimezone() : "UTC", clock);

        LocalDate safeFrom = range.from() != null ? range.from() : LocalDate.of(1970, 1, 1);
        List<WorkoutSession> sessions = sessionRepository.findCompletedInRange(userId, safeFrom, range.to());
        int totalDuration = sessions.stream().mapToInt(WorkoutSession::getDurationSeconds).sum();
        BigDecimal totalVolume = sessions.stream()
                .map(WorkoutSession::getTotalVolumeKg)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        boolean weeklyBuckets = range.from() == null || ChronoUnit.DAYS.between(range.from(), range.to()) > 14;
        Map<LocalDate, List<WorkoutSession>> buckets = new LinkedHashMap<>();
        for (WorkoutSession s : sessions) {
            LocalDate key = weeklyBuckets
                    ? s.getLocalDate().with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY))
                    : s.getLocalDate();
            buckets.computeIfAbsent(key, k -> new ArrayList<>()).add(s);
        }

        List<WorkoutBucketPoint> series = new ArrayList<>();
        for (Map.Entry<LocalDate, List<WorkoutSession>> entry : buckets.entrySet()) {
            List<WorkoutSession> list = entry.getValue();
            int dur = list.stream().mapToInt(WorkoutSession::getDurationSeconds).sum();
            BigDecimal vol = list.stream()
                    .map(WorkoutSession::getTotalVolumeKg)
                    .reduce(BigDecimal.ZERO, BigDecimal::add)
                    .setScale(2, RoundingMode.HALF_UP);
            series.add(new WorkoutBucketPoint(
                    entry.getKey(),
                    entry.getKey().toString(),
                    list.size(),
                    dur,
                    vol
            ));
        }

        long daysSpan = range.from() != null
                ? Math.max(1, ChronoUnit.DAYS.between(range.from(), range.to()) + 1)
                : (sessions.isEmpty() ? 7 : Math.max(7, ChronoUnit.DAYS.between(sessions.get(0).getLocalDate(), range.today()) + 1));
        double weeks = Math.max(1.0, daysSpan / 7.0);
        BigDecimal avgPerWeek = BigDecimal.valueOf(sessions.size() / weeks).setScale(2, RoundingMode.HALF_UP);

        LocalDate thisWeekStart = range.today().with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        List<LocalDate> allDates = sessionRepository.findDistinctCompletedDatesByUserId(userId);
        int currentWeekCount = (int) allDates.stream().filter(d -> !d.isBefore(thisWeekStart) && !d.isAfter(range.today())).count();
        StreakResult streak = computeDailyStreaks(allDates, range.today());

        return new WorkoutAnalyticsResponse(
                range.period(),
                range.from(),
                range.to(),
                sessions.size(),
                totalDuration,
                totalVolume,
                avgPerWeek,
                weeklyTarget,
                currentWeekCount,
                streak.current(),
                streak.longest(),
                !sessions.isEmpty(),
                series
        );
    }

    @Transactional(readOnly = true)
    public MuscleAnalyticsResponse getMuscleAnalytics(String periodParam, LocalDate fromParam, LocalDate toParam) {
        UUID userId = CurrentUser.requireUserId();
        UserProfile profile = profileRepository.findById(userId).orElse(null);
        ResolvedRange range = DateRangeResolver.resolve(
                periodParam, fromParam, toParam, profile != null ? profile.getTimezone() : "UTC", clock);

        LocalDate safeFrom = range.from() != null ? range.from() : LocalDate.of(1970, 1, 1);
        List<EligibleCompletedSetRow> sets = setRepository.findEligibleCompletedSetsForUser(userId, safeFrom, range.to());
        if (sets.isEmpty()) {
            return new MuscleAnalyticsResponse(range.period(), range.from(), range.to(), BigDecimal.ZERO, false, List.of());
        }

        Set<UUID> exerciseIds = sets.stream()
                .map(EligibleCompletedSetRow::getExerciseId)
                .filter(id -> id != null)
                .collect(Collectors.toSet());
        if (exerciseIds.isEmpty()) {
            return new MuscleAnalyticsResponse(range.period(), range.from(), range.to(), BigDecimal.ZERO, false, List.of());
        }

        Map<UUID, MuscleGroup> muscleMap = new HashMap<>();
        for (MuscleGroup mg : muscleGroupRepository.findAll()) {
            muscleMap.put(mg.getId(), mg);
        }

        Map<UUID, List<ExerciseMuscleGroup>> emgByExercise = new HashMap<>();
        for (ExerciseMuscleGroup emg : emgRepository.findByIdExerciseIdIn(exerciseIds)) {
            emgByExercise.computeIfAbsent(emg.getId().getExerciseId(), k -> new ArrayList<>()).add(emg);
        }

        class Accum {
            final MuscleGroup mg;
            BigDecimal weightedSets = BigDecimal.ZERO;
            long primarySets = 0;
            long secondarySets = 0;
            BigDecimal weightedVolume = BigDecimal.ZERO;
            Accum(MuscleGroup mg) { this.mg = mg; }
        }

        Map<UUID, Accum> accumMap = new HashMap<>();
        BigDecimal totalWeighted = BigDecimal.ZERO;

        for (EligibleCompletedSetRow s : sets) {
            if (s.getExerciseId() == null) continue;
            List<ExerciseMuscleGroup> mappings = emgByExercise.getOrDefault(s.getExerciseId(), List.of());
            BigDecimal setVol = (s.getWeightKg() != null && s.getReps() != null && s.getReps() > 0)
                    ? s.getWeightKg().multiply(BigDecimal.valueOf(s.getReps()))
                    : BigDecimal.ZERO;

            for (ExerciseMuscleGroup emg : mappings) {
                MuscleGroup mg = muscleMap.get(emg.getId().getMuscleGroupId());
                if (mg == null) continue;
                boolean isPrimary = "PRIMARY".equals(emg.getRole());
                BigDecimal weight = isPrimary ? BigDecimal.ONE : BigDecimal.valueOf(0.5);

                Accum a = accumMap.computeIfAbsent(mg.getId(), k -> new Accum(mg));
                a.weightedSets = a.weightedSets.add(weight);
                if (isPrimary) a.primarySets++;
                else a.secondarySets++;
                a.weightedVolume = a.weightedVolume.add(setVol.multiply(weight));
                totalWeighted = totalWeighted.add(weight);
            }
        }

        BigDecimal denom = totalWeighted;
        List<MuscleContributionItem> items = accumMap.values().stream()
                .map(a -> {
                    BigDecimal pct = denom.compareTo(BigDecimal.ZERO) > 0
                            ? a.weightedSets.divide(denom, 4, RoundingMode.HALF_UP)
                                    .multiply(BigDecimal.valueOf(100))
                                    .setScale(1, RoundingMode.HALF_UP)
                            : BigDecimal.ZERO;
                    return new MuscleContributionItem(
                            a.mg.getSlug(),
                            a.mg.getName(),
                            a.mg.getBodyRegion(),
                            a.weightedSets.setScale(1, RoundingMode.HALF_UP),
                            pct,
                            a.primarySets,
                            a.secondarySets,
                            a.weightedVolume.setScale(2, RoundingMode.HALF_UP)
                    );
                })
                .sorted(Comparator.comparing(MuscleContributionItem::weightedSets).reversed())
                .toList();

        return new MuscleAnalyticsResponse(
                range.period(),
                range.from(),
                range.to(),
                totalWeighted.setScale(1, RoundingMode.HALF_UP),
                totalWeighted.compareTo(BigDecimal.valueOf(6)) >= 0,
                items
        );
    }

    /**
     * Computes consecutive daily workout streaks from distinct completed local dates.
     */
    public static StreakResult computeDailyStreaks(List<LocalDate> sortedDistinctDates, LocalDate today) {
        if (sortedDistinctDates == null || sortedDistinctDates.isEmpty()) {
            return new StreakResult(0, 0);
        }

        int longest = 1;
        int run = 1;
        for (int i = 1; i < sortedDistinctDates.size(); i++) {
            if (sortedDistinctDates.get(i).equals(sortedDistinctDates.get(i - 1).plusDays(1))) {
                run++;
                if (run > longest) longest = run;
            } else if (!sortedDistinctDates.get(i).equals(sortedDistinctDates.get(i - 1))) {
                run = 1;
            }
        }

        LocalDate last = sortedDistinctDates.get(sortedDistinctDates.size() - 1);
        int current = 0;
        if (last.equals(today) || last.equals(today.minusDays(1))) {
            current = 1;
            for (int i = sortedDistinctDates.size() - 2; i >= 0; i--) {
                if (sortedDistinctDates.get(i).equals(sortedDistinctDates.get(i + 1).minusDays(1))) {
                    current++;
                } else {
                    break;
                }
            }
        }

        return new StreakResult(current, longest);
    }

    public record StreakResult(int current, int longest) {}
}
