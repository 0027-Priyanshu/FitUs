package com.fitus.analytics;

import com.fitus.analytics.AnalyticsDtos.BodyProgressResponse;
import com.fitus.analytics.AnalyticsDtos.GoalProgressSummary;
import com.fitus.analytics.AnalyticsDtos.WeightPoint;
import com.fitus.analytics.DateRangeResolver.ResolvedRange;
import com.fitus.goal.FitnessGoal;
import com.fitus.goal.FitnessGoalRepository;
import com.fitus.profile.UserProfile;
import com.fitus.profile.UserProfileRepository;
import com.fitus.profile.WeightHistory;
import com.fitus.profile.WeightHistoryRepository;
import com.fitus.security.CurrentUser;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class BodyProgressService {

    private final WeightHistoryRepository weightHistoryRepository;
    private final FitnessGoalRepository goalRepository;
    private final UserProfileRepository profileRepository;
    private final Clock clock;

    public BodyProgressService(
            WeightHistoryRepository weightHistoryRepository,
            FitnessGoalRepository goalRepository,
            UserProfileRepository profileRepository,
            Clock clock
    ) {
        this.weightHistoryRepository = weightHistoryRepository;
        this.goalRepository = goalRepository;
        this.profileRepository = profileRepository;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public BodyProgressResponse getBodyProgress(String periodParam, LocalDate fromParam, LocalDate toParam) {
        UUID userId = CurrentUser.requireUserId();
        UserProfile profile = profileRepository.findById(userId).orElse(null);
        String timezone = profile != null ? profile.getTimezone() : "UTC";
        ResolvedRange range = DateRangeResolver.resolve(periodParam, fromParam, toParam, timezone, clock);

        LocalDate queryFrom = range.from() != null ? range.from() : LocalDate.of(2000, 1, 1);
        List<WeightHistory> entries = weightHistoryRepository
                .findByUserIdAndRecordedDateBetweenOrderByRecordedDateAscRecordedAtAsc(userId, queryFrom, range.to());

        // Deduplicate same-date entries deterministically: latest recordedAt wins
        Map<LocalDate, WeightHistory> byDate = new LinkedHashMap<>();
        for (WeightHistory entry : entries) {
            byDate.put(entry.getRecordedDate(), entry);
        }

        List<WeightPoint> series = new ArrayList<>();
        boolean hasBodyFat = false;
        for (WeightHistory e : byDate.values()) {
            if (e.getBodyFatPct() != null) hasBodyFat = true;
            series.add(new WeightPoint(e.getRecordedDate(), e.getWeightKg(), e.getBodyFatPct()));
        }

        BigDecimal currentWeight = series.isEmpty()
                ? (profile != null ? profile.getCurrentWeightKg() : null)
                : series.get(series.size() - 1).weightKg();

        BigDecimal periodChange = series.size() >= 2
                ? series.get(series.size() - 1).weightKg().subtract(series.get(0).weightKg()).setScale(2, RoundingMode.HALF_UP)
                : null;

        BigDecimal change7d = computeDeltaFromDate(userId, currentWeight, range.today().minusDays(7));
        BigDecimal change30d = computeDeltaFromDate(userId, currentWeight, range.today().minusDays(30));

        GoalProgressSummary goalSummary = goalRepository.findByUserIdAndIsActiveTrue(userId)
                .map(goal -> buildGoalProgress(goal, currentWeight))
                .orElse(null);

        return new BodyProgressResponse(
                range.period(),
                range.from(),
                range.to(),
                currentWeight,
                change7d,
                change30d,
                periodChange,
                hasBodyFat,
                series.size() >= 2,
                series,
                goalSummary
        );
    }

    private BigDecimal computeDeltaFromDate(UUID userId, BigDecimal currentWeight, LocalDate baselineDate) {
        if (currentWeight == null) return null;
        Optional<WeightHistory> baseline = weightHistoryRepository
                .findFirstByUserIdAndRecordedDateLessThanEqualOrderByRecordedDateDescRecordedAtDesc(userId, baselineDate);
        return baseline
                .map(w -> currentWeight.subtract(w.getWeightKg()).setScale(2, RoundingMode.HALF_UP))
                .orElse(null);
    }

    static GoalProgressSummary buildGoalProgress(FitnessGoal goal, BigDecimal currentWeight) {
        BigDecimal start = goal.getStartWeightKg();
        BigDecimal target = goal.getTargetWeightKg();
        BigDecimal remaining = null;
        BigDecimal completionPct = null;

        if (currentWeight != null && target != null) {
            remaining = target.subtract(currentWeight).setScale(2, RoundingMode.HALF_UP);
            if (start != null && start.compareTo(target) != 0) {
                BigDecimal totalSpan = target.subtract(start);
                BigDecimal progressed = currentWeight.subtract(start);
                // Works for both loss (negative span) and gain (positive span)
                BigDecimal ratio = progressed.divide(totalSpan, 4, RoundingMode.HALF_UP)
                        .multiply(BigDecimal.valueOf(100));
                if (ratio.compareTo(BigDecimal.ZERO) < 0) ratio = BigDecimal.ZERO;
                if (ratio.compareTo(BigDecimal.valueOf(100)) > 0) ratio = BigDecimal.valueOf(100);
                completionPct = ratio.setScale(1, RoundingMode.HALF_UP);
            }
        }

        return new GoalProgressSummary(
                goal.getId(),
                goal.getGoalType(),
                goal.getTitle(),
                start,
                target,
                currentWeight,
                remaining,
                completionPct,
                goal.getTargetDate()
        );
    }
}
