package com.fitus.nutrition;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MealEntryRepository extends JpaRepository<MealEntry, UUID> {

    Optional<MealEntry> findByIdAndUserId(UUID id, UUID userId);

    List<MealEntry> findByUserIdAndLocalDateOrderByMealTypeAscCreatedAtAsc(UUID userId, LocalDate localDate);

    @Query("""
            SELECT m FROM MealEntry m
            WHERE m.userId = :userId
              AND m.localDate >= :fromDate
              AND m.localDate <= :toDate
            ORDER BY m.localDate ASC, m.createdAt ASC
            """)
    List<MealEntry> findByUserIdInRange(
            @Param("userId") UUID userId,
            @Param("fromDate") LocalDate fromDate,
            @Param("toDate") LocalDate toDate
    );
}
