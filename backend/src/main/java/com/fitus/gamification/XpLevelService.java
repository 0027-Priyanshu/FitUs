package com.fitus.gamification;

import com.fitus.user.UserXp;
import com.fitus.user.UserXpRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Instant;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class XpLevelService {

    public static final int BASE_WORKOUT_XP = 50;
    public static final int PLANNED_WORKOUT_BONUS_XP = 25;
    public static final int WEEKLY_TARGET_BONUS_XP = 100;

    private final XpLedgerRepository ledgerRepository;
    private final UserXpRepository userXpRepository;
    private final Clock clock;

    public XpLevelService(
            XpLedgerRepository ledgerRepository,
            UserXpRepository userXpRepository,
            Clock clock
    ) {
        this.ledgerRepository = ledgerRepository;
        this.userXpRepository = userXpRepository;
        this.clock = clock;
    }

    /**
     * Approved quadratic progression: xpRequiredForLevel(L) = 100 * (L - 1)^2
     */
    public static long xpRequiredForLevel(int level) {
        if (level <= 1) return 0L;
        long n = level - 1L;
        return 100L * n * n;
    }

    public static int calculateLevel(long totalXp) {
        if (totalXp <= 0L) return 1;
        int lvl = (int) Math.floor(Math.sqrt(totalXp / 100.0)) + 1;
        while (xpRequiredForLevel(lvl + 1) <= totalXp) {
            lvl++;
        }
        while (lvl > 1 && xpRequiredForLevel(lvl) > totalXp) {
            lvl--;
        }
        return Math.max(1, lvl);
    }

    public static LevelProgress computeProgress(long totalXp) {
        long safeXp = Math.max(0L, totalXp);
        int level = calculateLevel(safeXp);
        long currentFloor = xpRequiredForLevel(level);
        long nextFloor = xpRequiredForLevel(level + 1);
        long xpInLevel = safeXp - currentFloor;
        long span = Math.max(1L, nextFloor - currentFloor);
        BigDecimal pct = BigDecimal.valueOf(xpInLevel)
                .divide(BigDecimal.valueOf(span), 4, RoundingMode.HALF_UP)
                .multiply(BigDecimal.valueOf(100))
                .setScale(1, RoundingMode.HALF_UP);
        return new LevelProgress(safeXp, level, xpInLevel, nextFloor - currentFloor, nextFloor, pct);
    }

    /**
     * Idempotently awards XP using (userId, sourceType, sourceId) uniqueness.
     * Returns true if newly awarded, false if duplicate/ignored.
     */
    @Transactional
    public boolean awardXp(UUID userId, String sourceType, UUID sourceId, int xpDelta, String description) {
        if (xpDelta == 0) return false;
        if (ledgerRepository.existsByUserIdAndSourceTypeAndSourceId(userId, sourceType, sourceId)) {
            return false;
        }
        Instant now = clock.instant();
        ledgerRepository.save(new XpLedger(UUID.randomUUID(), userId, sourceType, sourceId, xpDelta, description, now));

        UserXp userXp = userXpRepository.findById(userId).orElseGet(() -> new UserXp(userId, now));
        long nextTotal = Math.max(0L, userXp.getTotalXp() + xpDelta);
        int nextLevel = calculateLevel(nextTotal);
        userXp.addXpAndSetLevel(xpDelta, nextLevel, now);
        userXpRepository.save(userXp);
        return true;
    }

    public record LevelProgress(
            long totalXp,
            int currentLevel,
            long xpInCurrentLevel,
            long xpRequiredForNextLevel,
            long nextLevelTotalXp,
            BigDecimal progressPct
    ) {}
}
