package com.fitus.gamification;

import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface XpLedgerRepository extends JpaRepository<XpLedger, UUID> {

    boolean existsByUserIdAndSourceTypeAndSourceId(UUID userId, String sourceType, UUID sourceId);

    Page<XpLedger> findByUserIdOrderByCreatedAtDescIdDesc(UUID userId, Pageable pageable);
}
