package com.fitus.exercise;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;

@Entity
@Table(name = "muscle_groups")
public class MuscleGroup {

    @Id
    private UUID id;

    @Column(nullable = false, unique = true, length = 40)
    private String slug;

    @Column(nullable = false, length = 60)
    private String name;

    @Column(name = "body_region", nullable = false, length = 30)
    private String bodyRegion;

    protected MuscleGroup() {}

    public MuscleGroup(UUID id, String slug, String name, String bodyRegion) {
        this.id = id;
        this.slug = slug;
        this.name = name;
        this.bodyRegion = bodyRegion;
    }

    public UUID getId() { return id; }
    public String getSlug() { return slug; }
    public String getName() { return name; }
    public String getBodyRegion() { return bodyRegion; }
}
