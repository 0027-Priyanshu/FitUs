package com.fitus.profile;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WeightHistoryRepository extends JpaRepository<WeightHistory, UUID> {

    List<WeightHistory> findByUserIdOrderByRecordedDateDescRecordedAtDesc(UUID userId);
}
