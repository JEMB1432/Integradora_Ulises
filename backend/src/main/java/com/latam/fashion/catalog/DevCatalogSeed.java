package com.latam.fashion.catalog;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.latam.fashion.api.StorefrontDto.Product;
import com.latam.fashion.api.StorefrontDto.Review;
import com.latam.fashion.api.StorefrontDto.Variant;
import java.util.List;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.sql.init.dependency.DependsOnDatabaseInitialization;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.core.io.ClassPathResource;

@Profile("dev")
@ConditionalOnProperty(name = "quickui.catalog.seed-demo", havingValue = "true")
@Configuration(proxyBeanMethods = false)
class DevCatalogSeed {
    @Bean
    @DependsOnDatabaseInitialization
    ApplicationRunner seedCatalog(ObjectMapper mapper, Inventory inventory, DynamoCatalog catalog) {
        return args -> {
            try (var source = new ClassPathResource("catalog/dev-catalog.json").getInputStream()) {
                var data = mapper.readValue(source, DemoCatalog.class);
                data.variants().forEach(inventory::ensureSku);
                data.products().forEach(product -> catalog.saveProduct(product, true));
                data.reviews().forEach(review -> catalog.saveReview(review, true));
            }
        };
    }

    private record DemoCatalog(List<Product> products, List<Variant> variants, List<Review> reviews) {}
}
