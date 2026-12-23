package com.fitus.common;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DomainOutboxEventRepository extends JpaRepository<DomainOutboxEvent, UUID> {}
