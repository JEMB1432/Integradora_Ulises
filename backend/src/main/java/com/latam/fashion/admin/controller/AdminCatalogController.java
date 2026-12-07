package com.latam.fashion.admin.controller;

import com.latam.fashion.admin.AdminAudit;
import com.latam.fashion.api.InvalidFieldException;
import com.latam.fashion.api.StorefrontDto.Product;
import com.latam.fashion.api.StorefrontDto.Review;
import com.latam.fashion.api.StorefrontDto.Variant;
import com.latam.fashion.catalog.CatalogService;
import com.latam.fashion.catalog.DynamoCatalog;
import com.latam.fashion.order.service.OrderCosts;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Map;
import jakarta.validation.constraints.Pattern;
import java.math.BigDecimal;
import java.util.Locale;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/admin")
public class AdminCatalogController {
    private final CatalogService catalog;
    private final DynamoCatalog storage;
    private final OrderCosts costs;

    public AdminCatalogController(CatalogService catalog, DynamoCatalog storage, OrderCosts costs) {
        this.catalog = catalog;
        this.storage = storage;
        this.costs = costs;
    }

    @GetMapping("/products")
    public List<AdminProduct> products() {
        var products = storage.adminProducts();
        var stock = catalog.adminVariants(products);
        var unitCosts = costs.unitCosts();
        return products.stream().map(product -> new AdminProduct(product, stock.getOrDefault(product.id(), List.of()),
                unitCosts.get(product.id()))).toList();
    }

    @PutMapping("/categories/{id}/filters")
    public DynamoCatalog.Category filters(@PathVariable String id, @Valid @RequestBody CategoryFilters input) {
        var category = storage.saveFilters(id, input.filters());
        AdminAudit.record("category_filters", id, "keys=" + String.join(",", category.filters().keySet()));
        return category;
    }

    public record CategoryFilters(@NotNull @Size(max = 20) Map<
            @Pattern(regexp = "[A-Za-z][A-Za-z0-9_-]{0,63}") String, @NotBlank @Size(max = 80) String> filters) {}

    @PostMapping("/products")
    public Product createProduct(@Valid @RequestBody Product product) {
        if (product.active()) {
            throw new InvalidFieldException("active", "Crea primero un borrador y registra un SKU antes de publicar.");
        }
        storage.createProduct(product);
        AdminAudit.record("product_created", product.id(), "active=false");
        return product;
    }

    @PutMapping("/products/{id}")
    public Product updateProduct(@PathVariable String id, @Valid @RequestBody Product product) {
        if (!id.equals(product.id())) throw new InvalidFieldException("id", "El ID debe coincidir con la ruta.");
        catalog.saveProduct(product);
        AdminAudit.record("product_updated", id, "active=" + product.active());
        return product;
    }

    @PutMapping("/products/{id}/variants/{sku}")
    public Variant registerVariant(@PathVariable String id, @PathVariable @NotBlank @Size(max = 191) String sku,
                                   @Valid @RequestBody VariantRequest request) {
        var variant = catalog.registerVariant(id, sku, request.size(), request.color(), request.stock());
        AdminAudit.record("sku_registered", sku, "stock=" + variant.stock());
        return variant;
    }

    @PutMapping("/products/{id}/variants/{sku}/stock")
    public Variant stock(@PathVariable String id, @PathVariable String sku, @Valid @RequestBody StockRequest input) {
        var variant = catalog.setAvailableStock(id, sku, input.expected(), input.stock());
        AdminAudit.record("stock_updated", sku, "from=" + input.expected() + ",to=" + variant.stock());
        return variant;
    }

    @PutMapping("/products/{id}/cost")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cost(@PathVariable String id, @Valid @RequestBody CostRequest input) {
        if (storage.product(id).isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        costs.updateUnitCost(id, input.unitCostMxn());
        AdminAudit.record("unit_cost_updated", id, "mxn=" + input.unitCostMxn());
    }

    @GetMapping("/reviews/pending")
    public List<Review> pendingReviews() {
        return storage.adminReviews().filter(review -> "pending".equals(review.status())).toList();
    }

    @PutMapping("/reviews/{id}/moderate")
    public Review moderateReview(@PathVariable String id, @RequestParam String status) {
        String normalized = status.toLowerCase(Locale.ROOT);
        if (!Set.of("approved", "rejected").contains(normalized)) {
            throw new InvalidFieldException("status", "Usa approved o rejected.");
        }
        Review review = storage.adminReviews().filter(candidate -> id.equals(candidate.id())).findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (normalized.equals(review.status())) return review;
        if ("approved".equals(normalized) && !review.verifiedOrder()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "La reseña no tiene una compra entregada verificada.");
        }
        var updated = new Review(review.id(), review.productId(), review.author(), review.verifiedOrder(),
                review.rating(), review.date(), review.text(), review.variantInfo(), normalized);
        storage.moderateReview(updated);
        AdminAudit.record("review_moderated", review.id(), "status=" + normalized);
        return updated;
    }

    public record VariantRequest(@NotBlank @Size(max = 64) String size, @NotBlank @Size(max = 128) String color,
                                 @PositiveOrZero @Max(1_000_000) int stock) {}
    public record StockRequest(@NotNull @PositiveOrZero @Max(1_000_000) Integer expected,
                               @NotNull @PositiveOrZero @Max(1_000_000) Integer stock) {}
    public record CostRequest(@PositiveOrZero @jakarta.validation.constraints.Digits(integer = 12, fraction = 2)
                              BigDecimal unitCostMxn) {}
    public record AdminProduct(Product product, List<Variant> variants, BigDecimal unitCostMxn) {}
}
