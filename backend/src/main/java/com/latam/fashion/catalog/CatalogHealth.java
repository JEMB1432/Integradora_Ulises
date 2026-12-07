package com.latam.fashion.catalog;

import org.springframework.boot.health.contributor.Health;
import org.springframework.boot.health.contributor.HealthIndicator;
import org.springframework.stereotype.Component;

@Component("catalog")
class CatalogHealth implements HealthIndicator {
    private final DynamoCatalog catalog;

    CatalogHealth(DynamoCatalog catalog) {
        this.catalog = catalog;
    }

    @Override
    public Health health() {
        return catalog.ready() ? Health.up().build() : Health.down().build();
    }
}
