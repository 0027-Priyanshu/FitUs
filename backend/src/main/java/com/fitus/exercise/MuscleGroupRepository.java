package com.fitus.exercise;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MuscleGroupRepository extends JpaRepository<MuscleGroup, UUID> {

    List<MuscleGroup> findAllByOrderByBodyRegionAscNameAsc();

    List<MuscleGroup> findBySlugIn(Collection<String> slugs);
}
