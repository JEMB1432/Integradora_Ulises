package com.latam.fashion.catalog;

import com.latam.fashion.api.StorefrontDto.Variant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class Inventory {
    private static final String SELECT = "SELECT sku, product_id, size, color, stock FROM inventory";
    private static final RowMapper<Variant> VARIANT = (rs, row) -> new Variant(rs.getString("sku"),
            rs.getString("product_id"), rs.getString("size"), rs.getString("color"), rs.getInt("stock"));
    private final NamedParameterJdbcTemplate jdbc;

    public Inventory(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<Variant> forProducts(Collection<String> ids) {
        if (ids.isEmpty()) return List.of();
        return jdbc.query(SELECT + " WHERE product_id IN (:ids) ORDER BY sku", Map.of("ids", ids), VARIANT);
    }

    public Optional<Variant> bySku(String sku) {
        return jdbc.query(SELECT + " WHERE sku = :sku", Map.of("sku", sku), VARIANT).stream().findFirst();
    }

    public void ensureSku(Variant variant) {
        jdbc.update("""
                INSERT INTO inventory (sku, product_id, size, color, stock)
                VALUES (:sku, :product, :size, :color, :stock)
                ON DUPLICATE KEY UPDATE stock = inventory.stock
                """, Map.of("sku", variant.sku(), "product", variant.productId(), "size", variant.size(),
                "color", variant.color(), "stock", variant.stock()));
    }

    public boolean deduct(String sku, int quantity) {
        return jdbc.update("UPDATE inventory SET stock = stock - :quantity WHERE sku = :sku AND stock >= :quantity",
                Map.of("sku", sku, "quantity", quantity)) == 1;
    }

    public boolean setAvailableStock(String product, String sku, int expected, int stock) {
        return jdbc.update("""
                UPDATE inventory SET stock = :stock
                WHERE sku = :sku AND product_id = :product AND stock = :expected
                """, Map.of("sku", sku, "product", product, "expected", expected, "stock", stock)) == 1;
    }

    public void release(String sku, int quantity) {
        int rows = jdbc.update("UPDATE inventory SET stock = stock + :quantity WHERE sku = :sku",
                Map.of("sku", sku, "quantity", quantity));
        if (rows != 1) throw new IllegalStateException("No se encontró el SKU de una reserva activa.");
    }
}
