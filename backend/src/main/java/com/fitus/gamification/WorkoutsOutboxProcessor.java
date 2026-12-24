package com.fitus.gamification;

import com.fitus.common.DomainOutboxEvent;
import com.fitus.common.DomainOutboxEventRepository;
import com.fitus.workout.WorkoutSession;
import com.fitus.workout.WorkoutSessionRepository;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Transactional PostgreSQL outbox consumer for WORKOUT_COMPLETED events.
 * Uses FOR UPDATE SKIP LOCKED — zero Kafka/Redis required.
 */
@Service
public class WorkoutsOutboxProcessor {

    private static final Logger log = LoggerFactory.getLogger(WorkoutsOutboxProcessor.class);
    private static final int BATCH_SIZE = 20;
    private static final int MAX_RETRIES = 5;

    private final DomainOutboxEventRepository outboxRepository;
    private final WorkoutSessionRepository sessionRepository;
    private final XpLevelService xpLevelService;
    private final StreakService streakService;
    private final AchievementEvaluatorService achievementEvaluatorService;
    private final Clock clock;

    public WorkoutsOutboxProcessor(
            DomainOutboxEventRepository outboxRepository,
            WorkoutSessionRepository sessionRepository,
            XpLevelService xpLevelService,
            StreakService streakService,
            AchievementEvaluatorService achievementEvaluatorService,
            Clock clock
    ) {
        this.outboxRepository = outboxRepository;
        this.sessionRepository = sessionRepository;
        this.xpLevelService = xpLevelService;
        this.streakService = streakService;
        this.achievementEvaluatorService = achievementEvaluatorService;
        this.clock = clock;
    }

    @Scheduled(fixedDelayString = "${fitus.gamification.outbox-poll-ms:10000}")
    @Transactional
    public int processPendingEvents() {
        List<DomainOutboxEvent> events = outboxRepository.claimPendingEvents(
                "WORKOUT_COMPLETED", clock.instant(), BATCH_SIZE);
        int processed = 0;

        for (DomainOutboxEvent event : events) {
            try {
                processSingleWorkoutCompleted(event.getAggregateId());
                event.markProcessed(clock.instant());
                outboxRepository.save(event);
                processed++;
            } catch (Exception ex) {
                log.warn("Failed processing outbox event {} (attempt {}): {}",
                        event.getId(), event.getRetryCount() + 1, ex.getMessage());
                event.recordFailure(clock.instant(), MAX_RETRIES);
                outboxRepository.save(event);
            }
        }
        return processed;
    }

    void processSingleWorkoutCompleted(UUID sessionId) {
        WorkoutSession session = sessionRepository.findById(sessionId).orElse(null);
        if (session == null || session.getDeletedAt() != null || !"COMPLETED".equals(session.getStatus())) {
            return;
        }
        UUID userId = session.getUserId();

        // 1. Base workout XP
        xpLevelService.awardXp(
                userId,
                "WORKOUT_BASE",
                session.getId(),
                XpLevelService.BASE_WORKOUT_XP,
                "Completed workout: " + session.getTitle()
        );

        // 2. Planned workout bonus
        if (session.getWorkoutDayId() != null) {
            xpLevelService.awardXp(
                    userId,
                    "WORKOUT_PLANNED_BONUS",
                    session.getId(),
                    XpLevelService.PLANNED_WORKOUT_BONUS_XP,
                    "Planned routine bonus: " + session.getTitle()
            );
        }

        // 3. Daily & weekly consistency streaks
        StreakService.WeeklyUpdateResult streakRes = streakService.recordCompletedWorkoutDate(userId, session.getLocalDate());
        if (streakRes.weeklyTargetNewlyMet()) {
            UUID weekSourceId = UUID.nameUUIDFromBytes(
                    (userId + ":" + streakRes.weekStart()).getBytes(StandardCharsets.UTF_8));
            xpLevelService.awardXp(
                    userId,
                    "WEEKLY_TARGET_BONUS",
                    weekSourceId,
                    XpLevelService.WEEKLY_TARGET_BONUS_XP,
                    "Weekly workout target reached (" + streakRes.weekStart() + ")"
            );
        }

        // 4. Evaluate and unlock achievements
        AchievementEvaluatorService.UserMetricSnapshot metrics = achievementEvaluatorService.computeMetrics(userId);
        achievementEvaluatorService.evaluateAndUnlock(userId, metrics);
    }
}
