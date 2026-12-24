package com.fitus.exercise;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.io.Serializable;
import java.util.Objects;
import java.util.UUID;

@Entity
@Table(name = "exercise_muscle_groups")
public class ExerciseMuscleGroup {

    @EmbeddedId
    private Id id;

    @Column(nullable = false, length = 15)
    private String role;

    protected ExerciseMuscleGroup() {}

    public ExerciseMuscleGroup(UUID exerciseId, UUID muscleGroupId, String role) {
        this.id = new Id(exerciseId, muscleGroupId);
        this.role = role;
    }

    public Id getId() { return id; }
    public UUID getExerciseId() { return id.getExerciseId(); }
    public UUID getMuscleGroupId() { return id.getMuscleGroupId(); }
    public String getRole() { return role; }

    @Embeddable
    public static class Id implements Serializable {

        @Column(name = "exercise_id")
        private UUID exerciseId;

        @Column(name = "muscle_group_id")
        private UUID muscleGroupId;

        protected Id() {}

        public Id(UUID exerciseId, UUID muscleGroupId) {
            this.exerciseId = exerciseId;
            this.muscleGroupId = muscleGroupId;
        }

        public UUID getExerciseId() { return exerciseId; }
        public UUID getMuscleGroupId() { return muscleGroupId; }

        @Override
        public boolean equals(Object o) {
            if (this == o) return true;
            if (!(o instanceof Id other)) return false;
            return Objects.equals(exerciseId, other.exerciseId)
                    && Objects.equals(muscleGroupId, other.muscleGroupId);
        }

        @Override
        public int hashCode() {
            return Objects.hash(exerciseId, muscleGroupId);
        }
    }
}
