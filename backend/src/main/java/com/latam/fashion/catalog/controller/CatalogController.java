package com.latam.fashion.catalog.controller;

import com.latam.fashion.api.StorefrontDto.Product;
import com.latam.fashion.api.StorefrontDto.Review;
import com.latam.fashion.api.StorefrontDto.Variant;
import com.latam.fashion.catalog.CatalogService;
import com.latam.fashion.catalog.DynamoCatalog;
import com.latam.fashion.api.InvalidFieldException;
import com.latam.fashion.order.service.OrderService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/catalog")
public class CatalogController {
    private final CatalogService catalog;
    private final DynamoCatalog storage;
    private final OrderService orders;

    public CatalogController(CatalogService catalog, DynamoCatalog storage, OrderService orders) {
        this.catalog = catalog;
        this.storage = storage;
        this.orders = orders;
    }

    @GetMapping("/categories")
    public List<DynamoCatalog.Category> categories() {
        return catalog.categories();
    }

    @GetMapping("/products")
    public List<Product> products(@RequestParam(required = false) String categoryId) {
        return catalog.products(categoryId);
    }

    @GetMapping("/products/{id}")
    public Product product(@PathVariable String id) {
        return catalog.product(id);
    }

    @GetMapping("/products/{id}/variants")
    public List<Variant> variants(@PathVariable String id) {
        return catalog.variants(id);
    }

    @GetMapping("/products/{id}/reviews")
    public List<Review> reviews(@PathVariable String id) {
        return catalog.reviews(id);
    }

    @PostMapping("/products/{id}/reviews")
    public Review submitReview(@PathVariable String id, @Valid @RequestBody ReviewRequest input) {
        if (input.text().codePoints().anyMatch(value -> value == '<' || value == '>'
                || (Character.isISOControl(value) && value != '\r' && value != '\n' && value != '\t'))) {
            throw new InvalidFieldException("text", "Escribe la reseña en texto plano.");
        }
        catalog.product(id);
        var variants = orders.deliveredVariants(input.orderNumber(), input.email(), id);
        if (variants.isEmpty()) {
            throw new InvalidFieldException("orderNumber", "Ingresa el correo y número de un pedido entregado que incluya esta prenda.");
        }
        String key = UUID.nameUUIDFromBytes((input.orderNumber().strip().toUpperCase(java.util.Locale.ROOT)
                + "\n" + id).getBytes(java.nio.charset.StandardCharsets.UTF_8)).toString();
        var review = new Review(key, id, input.author().strip(), true,
                input.rating(), Instant.now().toString(), input.text().strip(), String.join(" · ", variants), "pending");
        storage.saveReview(review, true);
        return storage.review(id, key).orElseThrow();
    }

    public record ReviewRequest(@NotBlank @Size(max = 80) @Pattern(regexp = "[^<>\\p{Cntrl}]+") String author,
                                @NotBlank @Email @Size(max = 254) String email,
                                @NotBlank @Size(max = 255) String orderNumber,
                                @Min(1) @Max(5) int rating,
                                @NotBlank @Size(max = 1000) String text) {}
}
