package com.fitus.nutrition;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FoodServingRepository extends JpaRepository<FoodServing, UUID> {

    List<FoodServing> findByFoodIdOrderByIsDefaultDescGramsAsc(UUID foodId);

    List<FoodServing> findByFoodIdInOrderByIsDefaultDescGramsAsc(Collection<UUID> foodIds);
}
