package com.fitus.nutrition;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface FoodRepository extends JpaRepository<Food, UUID> {

    @Query("""
            SELECT f FROM Food f
            WHERE f.id = :id
              AND f.deletedAt IS NULL
              AND (f.isSystem = true OR f.createdByUserId = :userId)
            """)
    Optional<Food> findVisibleById(@Param("id") UUID id, @Param("userId") UUID userId);

    @Query("""
            SELECT f FROM Food f
            WHERE f.deletedAt IS NULL
              AND (f.isSystem = true OR f.createdByUserId = :userId)
              AND (:query = '' OR LOWER(f.name) LIKE LOWER(CONCAT('%', :query, '%')))
              AND (:category = '' OR f.category = :category)
              AND (:vegOnly = false OR f.isVegetarian = true)
            ORDER BY f.isSystem ASC, f.name ASC
            """)
    Page<Food> searchVisible(
            @Param("userId") UUID userId,
            @Param("query") String query,
            @Param("category") String category,
            @Param("vegOnly") boolean vegOnly,
            Pageable pageable
    );
}
