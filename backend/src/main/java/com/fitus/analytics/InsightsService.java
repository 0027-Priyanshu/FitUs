package com.fitus.analytics;

import com.fitus.analytics.AnalyticsDtos.InsightItem;
import com.fitus.analytics.AnalyticsDtos.InsightsResponse;
import com.fitus.analytics.AnalyticsDtos.MuscleAnalyticsResponse;
import com.fitus.analytics.AnalyticsDtos.MuscleContributionItem;
import com.fitus.analytics.AnalyticsDtos.PeriodComparison;
import com.fitus.profile.UserProfileRepository;
import com.fitus.security.CurrentUser;
import com.fitus.workout.WorkoutSession;
import com.fitus.workout.WorkoutSessionRepository;
import com.fitus.workout.WorkoutSetRepository;
import com.fitus.workout.WorkoutSetRepository.EligibleCompletedSetRow;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class InsightsService {

    private static final int PLATEAU_MIN_SESSIONS = 4;
    private static final BigDecimal PLATEAU_THRESHOLD_PCT = BigDecimal.ONE; // < 1% change

    private final WorkoutSessionRepository sessionRepository;
    private final WorkoutSetRepository setRepository;
    private final WorkoutAnalyticsService workoutAnalyticsService;
    private final UserProfileRepository profileRepository;
    private final Clock clock;

    public InsightsService(
            WorkoutSessionRepository sessionRepository,
            WorkoutSetRepository setRepository,
            WorkoutAnalyticsService workoutAnalyticsService,
            UserProfileRepository profileRepository,
            Clock clock
    ) {
        this.sessionRepository = sessionRepository;
        this.setRepository = setRepository;
        this.workoutAnalyticsService = workoutAnalyticsService;
        this.profileRepository = profileRepository;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public InsightsResponse getInsights() {
        UUID userId = CurrentUser.requireUserId();
        String tz = profileRepository.findById(userId).map(p -> p.getTimezone()).orElse("UTC");
        ZoneId zone = DateRangeResolver.resolveZone(tz);
        LocalDate today = LocalDate.now(clock.withZone(zone));

        PeriodComparison weekly = compareWindow(userId, "WEEKLY", today.minusDays(6), today, today.minusDays(13), today.minusDays(7));
        PeriodComparison monthly = compareWindow(userId, "MONTHLY", today.minusDays(29), today, today.minusDays(59), today.minusDays(30));

        List<InsightItem> insights = new ArrayList<>();

        // Consistency insight
        if (weekly.currentWorkouts() == 0 && weekly.previousWorkouts() == 0) {
            insights.add(new InsightItem(
                    "CONSISTENCY",
                    "Not enough recent workouts",
                    "Log completed sessions over the next two weeks to unlock consistency comparisons.",
                    "0 sessions",
                    "Last 14 days",
                    "INSUFFICIENT"
            ));
        } else {
            String deltaLabel = weekly.workoutDelta() >= 0 ? "+" + weekly.workoutDelta() : String.valueOf(weekly.workoutDelta());
            insights.add(new InsightItem(
                    "CONSISTENCY",
                    weekly.workoutDelta() >= 0 ? "Training frequency steady or up" : "Training frequency dipped",
                    "Completed " + weekly.currentWorkouts() + " workout(s) in the last 7 days compared to "
                            + weekly.previousWorkouts() + " in the prior 7 days.",
                    deltaLabel + " workouts",
                    "7D vs prior 7D",
                    "SUFFICIENT"
            ));
        }

        // Volume insight (zero-baseline safe)
        if (weekly.currentVolumeKg().compareTo(BigDecimal.ZERO) > 0 || weekly.previousVolumeKg().compareTo(BigDecimal.ZERO) > 0) {
            String metric = weekly.volumeChangePct() != null
                    ? (weekly.volumeChangePct().compareTo(BigDecimal.ZERO) >= 0 ? "+" : "") + weekly.volumeChangePct() + "%"
                    : (weekly.volumeDeltaKg().compareTo(BigDecimal.ZERO) >= 0 ? "+" : "") + weekly.volumeDeltaKg() + " kg";
            insights.add(new InsightItem(
                    "VOLUME",
                    "Weekly working volume comparison",
                    "Working volume excludes warm-up sets. Current 7-day volume is "
                            + weekly.currentVolumeKg() + " kg (prior 7 days: " + weekly.previousVolumeKg() + " kg).",
                    metric,
                    "7D vs prior 7D",
                    weekly.previousVolumeKg().compareTo(BigDecimal.ZERO) > 0 ? "SUFFICIENT" : "INSUFFICIENT"
            ));
        }

        // Muscle balance observation (informational only; requires sufficient sets)
        MuscleAnalyticsResponse muscles = workoutAnalyticsService.getMuscleAnalytics("30D", null, null);
        if (muscles.totalWeightedSets().compareTo(BigDecimal.TEN) >= 0 && !muscles.muscles().isEmpty()) {
            MuscleContributionItem top = muscles.muscles().get(0);
            insights.add(new InsightItem(
                    "MUSCLE_BALANCE",
                    "Most trained muscle group",
                    top.name() + " accounted for " + top.percentage() + "% of weighted working sets (primary=1.0, secondary=0.5) over the last 30 days. This reflects training distribution, not physical imbalance.",
                    top.percentage() + "%",
                    "Last 30 days",
                    "SUFFICIENT"
            ));
        } else {
            insights.add(new InsightItem(
                    "MUSCLE_BALANCE",
                    "Insufficient data for muscle balance",
                    "Complete at least 10 weighted working sets in a 30-day window before viewing muscle distribution observations.",
                    muscles.totalWeightedSets() + " sets",
                    "Last 30 days",
                    "INSUFFICIENT"
            ));
        }

        // Potential plateau indicator (>= 4 sessions in last 60 days and < 1% e1RM change)
        insights.addAll(detectPlateaus(userId, today.minusDays(59), today));

        boolean sufficientData = insights.stream().anyMatch(i -> "SUFFICIENT".equals(i.dataSufficiency()));
        return new InsightsResponse(weekly, monthly, sufficientData, insights, clock.instant());
    }

    private PeriodComparison compareWindow(
            UUID userId,
            String label,
            LocalDate currFrom,
            LocalDate currTo,
            LocalDate prevFrom,
            LocalDate prevTo
    ) {
        List<WorkoutSession> curr = sessionRepository.findCompletedInRange(userId, currFrom, currTo);
        List<WorkoutSession> prev = sessionRepository.findCompletedInRange(userId, prevFrom, prevTo);

        BigDecimal currVol = curr.stream().map(WorkoutSession::getTotalVolumeKg).reduce(BigDecimal.ZERO, BigDecimal::add).setScale(2, RoundingMode.HALF_UP);
        BigDecimal prevVol = prev.stream().map(WorkoutSession::getTotalVolumeKg).reduce(BigDecimal.ZERO, BigDecimal::add).setScale(2, RoundingMode.HALF_UP);
        BigDecimal volDelta = currVol.subtract(prevVol).setScale(2, RoundingMode.HALF_UP);
        BigDecimal volPct = prevVol.compareTo(BigDecimal.ZERO) > 0
                ? volDelta.divide(prevVol, 4, RoundingMode.HALF_UP).multiply(BigDecimal.valueOf(100)).setScale(1, RoundingMode.HALF_UP)
                : null;

        int currDur = curr.stream().mapToInt(WorkoutSession::getDurationSeconds).sum();
        int prevDur = prev.stream().mapToInt(WorkoutSession::getDurationSeconds).sum();

        return new PeriodComparison(
                label, currFrom, currTo, prevFrom, prevTo,
                curr.size(), prev.size(), curr.size() - prev.size(),
                currVol, prevVol, volDelta, volPct,
                currDur, prevDur, currDur - prevDur
        );
    }

    List<InsightItem> detectPlateaus(UUID userId, LocalDate from, LocalDate to) {
        List<EligibleCompletedSetRow> rows = setRepository.findEligibleCompletedSetsForUser(userId, from, to);
        if (rows.isEmpty()) return List.of();

        // exerciseId -> (sessionId -> best e1RM)
        Map<UUID, String> names = new LinkedHashMap<>();
        Map<UUID, Map<UUID, BigDecimal>> exSessions = new LinkedHashMap<>();

        for (EligibleCompletedSetRow r : rows) {
            if (r.getExerciseId() == null) continue;
            BigDecimal e1rm = StrengthAnalyticsService.calculateEpley1Rm(r.getWeightKg(), r.getReps());
            if (e1rm == null) continue;
            names.put(r.getExerciseId(), r.getExerciseName());
            exSessions
                    .computeIfAbsent(r.getExerciseId(), k -> new LinkedHashMap<>())
                    .merge(r.getSessionId(), e1rm, (a, b) -> a.compareTo(b) >= 0 ? a : b);
        }

        List<InsightItem> plateauInsights = new ArrayList<>();
        for (Map.Entry<UUID, Map<UUID, BigDecimal>> entry : exSessions.entrySet()) {
            List<BigDecimal> session1Rms = new ArrayList<>(entry.getValue().values());
            if (session1Rms.size() < PLATEAU_MIN_SESSIONS) continue;

            int mid = session1Rms.size() / 2;
            BigDecimal earlyBest = session1Rms.subList(0, mid).stream().max(BigDecimal::compareTo).orElse(BigDecimal.ZERO);
            BigDecimal lateBest = session1Rms.subList(mid, session1Rms.size()).stream().max(BigDecimal::compareTo).orElse(BigDecimal.ZERO);
            if (earlyBest.compareTo(BigDecimal.ZERO) <= 0) continue;

            BigDecimal changePct = lateBest.subtract(earlyBest)
                    .divide(earlyBest, 4, RoundingMode.HALF_UP)
                    .multiply(BigDecimal.valueOf(100))
                    .setScale(1, RoundingMode.HALF_UP);

            if (changePct.compareTo(PLATEAU_THRESHOLD_PCT) < 0) {
                String exName = names.getOrDefault(entry.getKey(), "Exercise");
                plateauInsights.add(new InsightItem(
                        "PLATEAU",
                        "Potential plateau: " + exName,
                        "Across " + session1Rms.size() + " completed sessions in the last 60 days, best estimated 1RM changed by "
                                + changePct + "% (informational indicator only, not a diagnosis).",
                        changePct + "% e1RM",
                        "Last 60 days",
                        "SUFFICIENT"
                ));
            }
        }
        return plateauInsights;
    }
}
