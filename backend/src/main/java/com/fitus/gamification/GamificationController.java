package com.fitus.gamification;

import com.fitus.common.PageResponse;
import com.fitus.gamification.GamificationDtos.AchievementItemResponse;
import com.fitus.gamification.GamificationDtos.GamificationSummaryResponse;
import com.fitus.gamification.GamificationDtos.XpLedgerItemResponse;
import com.fitus.profile.UserProfileRepository;
import com.fitus.security.CurrentUser;
import com.fitus.user.UserXp;
import com.fitus.user.UserXpRepository;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/gamification")
@Tag(name = "Gamification", description = "Server-authoritative XP, levels, dual streaks, achievements, and XP ledger")
public class GamificationController {

    private final UserXpRepository userXpRepository;
    private final XpLedgerRepository ledgerRepository;
    private final AchievementRepository achievementRepository;
    private final UserAchievementRepository userAchievementRepository;
    private final AchievementEvaluatorService evaluatorService;
    private final UserProfileRepository profileRepository;
    private final Clock clock;

    public GamificationController(
            UserXpRepository userXpRepository,
            XpLedgerRepository ledgerRepository,
            AchievementRepository achievementRepository,
            UserAchievementRepository userAchievementRepository,
            AchievementEvaluatorService evaluatorService,
            UserProfileRepository profileRepository,
            Clock clock
    ) {
        this.userXpRepository = userXpRepository;
        this.ledgerRepository = ledgerRepository;
        this.achievementRepository = achievementRepository;
        this.userAchievementRepository = userAchievementRepository;
        this.evaluatorService = evaluatorService;
        this.profileRepository = profileRepository;
        this.clock = clock;
    }

    @GetMapping("/summary")
    @Operation(summary = "Get authenticated user's XP, level progress, dual streaks, and latest unlocked badges")
    public ResponseEntity<GamificationSummaryResponse> getSummary() {
        UUID userId = CurrentUser.requireUserId();
        UserXp userXp = userXpRepository.findById(userId).orElse(null);
        long totalXp = userXp != null ? userXp.getTotalXp() : 0L;
        XpLevelService.LevelProgress prog = XpLevelService.computeProgress(totalXp);

        LocalDate today = resolveUserToday(userId);
        int dailyCurrent = StreakService.effectiveDailyStreak(userXp, today);
        int dailyLongest = userXp != null ? userXp.getDailyStreakLongest() : 0;
        int weeklyCurrent = StreakService.effectiveWeeklyStreak(userXp, today);
        int weeklyLongest = userXp != null ? userXp.getWeeklyStreakLongest() : 0;

        List<AchievementItemResponse> all = buildAchievementItems(userId, null, null);
        List<AchievementItemResponse> latestUnlocked = all.stream()
                .filter(AchievementItemResponse::unlocked)
                .sorted((a, b) -> b.unlockedAt().compareTo(a.unlockedAt()))
                .limit(3)
                .toList();
        int unlockedCount = (int) all.stream().filter(AchievementItemResponse::unlocked).count();

        return ResponseEntity.ok(new GamificationSummaryResponse(
                prog.totalXp(),
                prog.currentLevel(),
                prog.xpInCurrentLevel(),
                prog.xpRequiredForNextLevel(),
                prog.progressPct(),
                dailyCurrent,
                dailyLongest,
                weeklyCurrent,
                weeklyLongest,
                unlockedCount,
                all.size(),
                latestUnlocked
        ));
    }

    @GetMapping("/achievements")
    @Operation(summary = "List all seeded achievements with live progress and unlock status")
    public ResponseEntity<List<AchievementItemResponse>> getAchievements(
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String tier
    ) {
        UUID userId = CurrentUser.requireUserId();
        return ResponseEntity.ok(buildAchievementItems(userId, category, tier));
    }

    @GetMapping("/xp-ledger")
    @Operation(summary = "List paginated immutable XP history for the authenticated user")
    public ResponseEntity<PageResponse<XpLedgerItemResponse>> getXpLedger(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        UUID userId = CurrentUser.requireUserId();
        int safePage = Math.max(0, page);
        int safeSize = Math.min(50, Math.max(1, size));

        Page<XpLedger> ledgerPage = ledgerRepository.findByUserIdOrderByCreatedAtDescIdDesc(
                userId, PageRequest.of(safePage, safeSize));
        List<XpLedgerItemResponse> items = ledgerPage.getContent().stream()
                .map(e -> new XpLedgerItemResponse(
                        e.getId(), e.getSourceType(), e.getSourceId(), e.getXpDelta(), e.getDescription(), e.getCreatedAt()))
                .toList();

        return ResponseEntity.ok(new PageResponse<>(
                items, ledgerPage.getNumber(), ledgerPage.getSize(),
                ledgerPage.getTotalElements(), ledgerPage.getTotalPages()));
    }

    private List<AchievementItemResponse> buildAchievementItems(UUID userId, String category, String tier) {
        AchievementEvaluatorService.UserMetricSnapshot metrics = evaluatorService.computeMetrics(userId);
        List<Achievement> catalogue = achievementRepository.findAllByOrderByCategoryAscTargetValueAsc();
        Map<UUID, UserAchievement> unlockedMap = userAchievementRepository
                .findByUserIdOrderByUnlockedAtDesc(userId)
                .stream()
                .collect(Collectors.toMap(UserAchievement::getAchievementId, ua -> ua, (a, b) -> a));

        String catFilter = (category != null && !category.isBlank() && !"ALL".equalsIgnoreCase(category))
                ? category.trim().toUpperCase(Locale.ROOT) : null;
        String tierFilter = (tier != null && !tier.isBlank() && !"ALL".equalsIgnoreCase(tier))
                ? tier.trim().toUpperCase(Locale.ROOT) : null;

        return catalogue.stream()
                .filter(a -> catFilter == null || catFilter.equals(a.getCategory()))
                .filter(a -> tierFilter == null || tierFilter.equals(a.getTier()))
                .map(a -> {
                    UserAchievement ua = unlockedMap.get(a.getId());
                    boolean unlocked = ua != null;
                    long current = unlocked ? a.getTargetValue() : Math.min(a.getTargetValue(), metrics.valueFor(a.getMetricType()));
                    BigDecimal pct = BigDecimal.valueOf(current)
                            .divide(BigDecimal.valueOf(Math.max(1, a.getTargetValue())), 4, RoundingMode.HALF_UP)
                            .multiply(BigDecimal.valueOf(100))
                            .setScale(1, RoundingMode.HALF_UP);
                    if (pct.compareTo(BigDecimal.valueOf(100)) > 0) pct = BigDecimal.valueOf(100);
                    return new AchievementItemResponse(
                            a.getId(), a.getSlug(), a.getTitle(), a.getDescription(),
                            a.getCategory(), a.getTier(), a.getMetricType(), a.getTargetValue(),
                            current, pct, a.getXpReward(), a.getAccent(), unlocked,
                            unlocked ? ua.getUnlockedAt() : null
                    );
                })
                .toList();
    }

    private LocalDate resolveUserToday(UUID userId) {
        return profileRepository.findById(userId)
                .map(p -> {
                    try {
                        return LocalDate.now(clock.withZone(ZoneId.of(p.getTimezone())));
                    } catch (Exception ex) {
                        return LocalDate.now(clock);
                    }
                })
                .orElseGet(() -> LocalDate.now(clock));
    }
}
