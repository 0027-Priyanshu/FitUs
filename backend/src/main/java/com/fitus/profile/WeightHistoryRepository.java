package com.fitus.profile;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WeightHistoryRepository extends JpaRepository<WeightHistory, UUID> {

    List<WeightHistory> findByUserIdOrderByRecordedDateDescRecordedAtDesc(UUID userId);

    List<WeightHistory> findByUserIdAndRecordedDateBetweenOrderByRecordedDateAscRecordedAtAsc(
            UUID userId,
            LocalDate fromDate,
            LocalDate toDate
    );

    Optional<WeightHistory> findFirstByUserIdAndRecordedDateLessThanEqualOrderByRecordedDateDescRecordedAtDesc(
            UUID userId,
            LocalDate date
    );
}
