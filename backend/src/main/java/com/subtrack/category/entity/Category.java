package com.subtrack.category.entity;

import com.subtrack.common.enums.CapabilityGroup;
import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "categories")
public class Category {
    @Id
    private UUID id;

    @Column(nullable = false, unique = true, length = 60)
    private String slug;

    @Column(nullable = false, length = 80)
    private String name;

    @Column(nullable = false, length = 16)
    private String color;

    @Enumerated(EnumType.STRING)
    @Column(name = "capability_group", nullable = false, length = 50)
    private CapabilityGroup capabilityGroup;

    public UUID getId() { return id; }
    public String getSlug() { return slug; }
    public String getName() { return name; }
    public String getColor() { return color; }
    public CapabilityGroup getCapabilityGroup() { return capabilityGroup; }
}

