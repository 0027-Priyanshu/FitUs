package com.fitus.gamification;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;

@Entity
@Table(name = "achievements")
public class Achievement {

    @Id
    private UUID id;

    @Column(nullable = false, unique = true, length = 60)
    private String slug;

    @Column(nullable = false, length = 100)
    private String title;

    @Column(nullable = false, length = 255)
    private String description;

    @Column(nullable = false, length = 30)
    private String category;

    @Column(nullable = false, length = 15)
    private String tier;

    @Column(name = "metric_type", nullable = false, length = 40)
    private String metricType;

    @Column(name = "target_value", nullable = false)
    private int targetValue;

    @Column(name = "xp_reward", nullable = false)
    private int xpReward;

    @Column(nullable = false, length = 15)
    private String accent;

    protected Achievement() {}

    public UUID getId() { return id; }
    public String getSlug() { return slug; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public String getCategory() { return category; }
    public String getTier() { return tier; }
    public String getMetricType() { return metricType; }
    public int getTargetValue() { return targetValue; }
    public int getXpReward() { return xpReward; }
    public String getAccent() { return accent; }
}
