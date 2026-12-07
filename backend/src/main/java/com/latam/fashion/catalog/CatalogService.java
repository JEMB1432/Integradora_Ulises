package com.latam.fashion.catalog;

import com.latam.fashion.api.InvalidFieldException;
import com.latam.fashion.api.StorefrontDto.*;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class CatalogService {
    private final DynamoCatalog catalog;
    private final Inventory inventory;

    public CatalogService(DynamoCatalog catalog, Inventory inventory) {
        this.catalog = catalog;
        this.inventory = inventory;
    }

    public List<DynamoCatalog.Category> categories() {
        return catalog.categories();
    }

    public List<Product> products(String category) {
        var categories = category == null || category.isBlank()
                ? catalog.categories().stream().map(DynamoCatalog.Category::id).toList()
                : List.of(category);
        var products = categories.stream().flatMap(id -> catalog.activeProducts(id).stream()).toList();
        var variants = inventory.forProducts(products.stream().map(Product::id).toList()).stream()
                .collect(Collectors.groupingBy(Variant::productId));
        return products.stream().map(product -> withStock(product, variants.getOrDefault(product.id(), List.of())))
                .filter(Objects::nonNull).toList();
    }

    public Product product(String id) {
        Product product = activeProduct(id);
        Product available = withStock(product, inventory.forProducts(List.of(id)));
        if (available == null) throw missing();
        return available;
    }

    public List<Variant> variants(String id) {
        var variants = matchingVariants(activeProduct(id), inventory.forProducts(List.of(id)));
        if (variants.isEmpty()) throw missing();
        return variants;
    }

    public List<Review> reviews(String id) {
        variants(id);
        return catalog.approvedReviews(id);
    }

    public void saveProduct(Product product) {
        if (product.active() && matchingVariants(product, inventory.forProducts(List.of(product.id()))).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Registra un SKU antes de publicar la ficha.");
        }
        catalog.saveProduct(product, false);
    }

    public Variant registerVariant(String productId, String sku, String size, String color, int stock) {
        Product product = catalog.product(productId).orElseThrow(CatalogService::missing);
        var variant = new Variant(sku, productId, size, color, stock);
        if (matchingVariants(product, List.of(variant)).isEmpty()) {
            throw new InvalidFieldException("variant", "La talla y el color deben existir en la ficha.");
        }
        inventory.ensureSku(variant);
        return inventory.bySku(sku)
                .filter(current -> current.sku().equals(sku) && current.productId().equals(productId)
                        && current.size().equals(size) && current.color().equals(color))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT,
                        "El SKU o la combinación de talla y color ya están registrados."));
    }

    public Map<String, List<Variant>> adminVariants(List<Product> products) {
        return inventory.forProducts(products.stream().map(Product::id).toList()).stream()
                .collect(Collectors.groupingBy(Variant::productId));
    }

    public Variant setAvailableStock(String product, String sku, int expected, int stock) {
        var current = inventory.bySku(sku).filter(item -> product.equals(item.productId())).orElseThrow(CatalogService::missing);
        if (current.stock() == stock) return current;
        if (!inventory.setAvailableStock(product, sku, expected, stock)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "El stock cambió. Actualiza el inventario e inténtalo de nuevo.");
        }
        return new Variant(current.sku(), current.productId(), current.size(), current.color(), stock);
    }

    private Product activeProduct(String id) {
        return catalog.product(id).filter(Product::active).orElseThrow(CatalogService::missing);
    }

    private Product withStock(Product product, List<Variant> inventoryRows) {
        var variants = matchingVariants(product, inventoryRows);
        if (variants.isEmpty()) return null;
        Map<String, Integer> bySize = variants.stream().collect(Collectors.groupingBy(Variant::size,
                Collectors.summingInt(Variant::stock)));
        Set<String> inStockColors = variants.stream().filter(variant -> variant.stock() > 0)
                .map(Variant::color).collect(Collectors.toSet());
        return product.withAvailability(product.colors().stream().map(color -> new Color(color.name(),
                        color.hex(), color.accentHex(), inStockColors.contains(color.name()))).toList(),
                product.sizes().stream().map(size -> new Size(size.size(), size.label(),
                        bySize.getOrDefault(size.size(), 0))).toList());
    }

    private List<Variant> matchingVariants(Product product, List<Variant> variants) {
        var sizes = product.sizes().stream().map(Size::size).collect(Collectors.toSet());
        var colors = product.colors().stream().map(Color::name).collect(Collectors.toSet());
        return variants.stream().filter(variant -> sizes.contains(variant.size()) && colors.contains(variant.color()))
                .toList();
    }

    private static ResponseStatusException missing() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND);
    }
}
