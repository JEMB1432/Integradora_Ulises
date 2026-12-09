package com.latam.fashion.buyer;

import com.latam.fashion.api.InvalidFieldException;
import com.latam.fashion.api.OrderConflict;
import com.latam.fashion.api.StorefrontDto.CartItem;
import com.latam.fashion.api.StorefrontDto.Product;
import com.latam.fashion.catalog.DynamoCatalog;
import com.latam.fashion.catalog.Inventory;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class BuyerCart {
    private final JdbcTemplate jdbc;
    private final Inventory inventory;
    private final DynamoCatalog catalog;

    public BuyerCart(JdbcTemplate jdbc, Inventory inventory, DynamoCatalog catalog) {
        this.jdbc = jdbc;
        this.inventory = inventory;
        this.catalog = catalog;
    }

    public List<CartItem> list(long buyer) {
        return jdbc.query("""
                SELECT i.sku, i.product_id, i.size, i.color, i.stock, c.quantity
                FROM buyer_cart_items c JOIN inventory i ON i.sku = c.sku
                WHERE c.buyer_id = ? ORDER BY i.sku
                """, (row, index) -> {
            String sku = row.getString("sku");
            String productId = row.getString("product_id");
            String size = row.getString("size");
            String color = row.getString("color");
            int quantity = row.getInt("quantity");
            int stock = row.getInt("stock");
            return catalog.product(productId).filter(Product::active).filter(product -> isListed(product, size, color))
                    .map(product -> new CartItem(sku, productId, product.name(), product.priceMxn(), quantity,
                            size, color, product.images().getFirst(), product.collection(), product.composition(), stock))
                    .orElseGet(() -> new CartItem(sku, productId, "Prenda no disponible", BigDecimal.ZERO,
                            quantity, size, color, null, "", null, 0));
        }, buyer);
    }

    @Transactional
    public List<CartItem> change(long buyer, String sku, Integer requested) {
        lockBuyer(buyer);
        var line = jdbc.query("SELECT quantity FROM buyer_cart_items WHERE buyer_id = ? AND sku = ?",
                (row, index) -> row.getInt(1), buyer, sku).stream().findFirst();
        int quantity = requested == null ? line.orElse(0) + 1 : requested;
        if (quantity == 0) {
            jdbc.update("DELETE FROM buyer_cart_items WHERE buyer_id = ? AND sku = ?", buyer, sku);
        } else {
            if (line.isEmpty() && requested != null) throw OrderConflict.CART_CHANGED.failure();
            var variant = inventory.bySku(sku).orElseThrow(OrderConflict.STOCK_CONFLICT::failure);
            if (quantity > Math.min(99, variant.stock()) && quantity >= line.orElse(0)) throw OrderConflict.STOCK_CONFLICT.failure();
            if (quantity >= line.orElse(0) && catalog.product(variant.productId()).filter(Product::active)
                    .filter(product -> isListed(product, variant.size(), variant.color())).isEmpty()) {
                throw OrderConflict.STOCK_CONFLICT.failure();
            }
            if (line.isEmpty() && jdbc.queryForObject("SELECT COUNT(*) FROM buyer_cart_items WHERE buyer_id = ?",
                    Integer.class, buyer) >= 50) {
                throw new InvalidFieldException("sku", "La cesta admite hasta 50 variantes.");
            }
            jdbc.update("""
                    INSERT INTO buyer_cart_items (buyer_id, sku, line_id, quantity) VALUES (?, ?, ?, ?)
                    ON DUPLICATE KEY UPDATE quantity = ?
                    """, buyer, sku, UUID.randomUUID().toString(), quantity, quantity);
        }
        return list(buyer);
    }

    public void lockBuyer(long buyer) {
        jdbc.queryForObject("SELECT id FROM buyer_accounts WHERE id = ? FOR UPDATE", Long.class, buyer);
    }

    public Map<String, String> captureLines(long buyer, List<CartItem> items) {
        var quantities = items.stream().collect(Collectors.toMap(CartItem::id, CartItem::quantity));
        var lines = jdbc.query("SELECT sku, quantity, line_id FROM buyer_cart_items WHERE buyer_id = ?",
                (row, index) -> new Line(row.getString(1), row.getInt(2), row.getString(3)), buyer);
        if (quantities.size() != lines.size() || lines.stream().anyMatch(line ->
                !Integer.valueOf(line.quantity()).equals(quantities.get(line.sku())))) {
            throw OrderConflict.CART_CHANGED.failure();
        }
        return lines.stream().collect(Collectors.toMap(Line::sku, Line::id));
    }

    public void clearPaidLines(long buyer, long order) {
        lockBuyer(buyer);
        jdbc.update("""
                DELETE c FROM buyer_cart_items c JOIN order_items i ON i.sku = c.sku AND i.cart_line_id = c.line_id
                WHERE c.buyer_id = ? AND i.order_id = ? AND c.quantity <= i.quantity
                """, buyer, order);
        jdbc.update("""
                UPDATE buyer_cart_items c JOIN order_items i ON i.sku = c.sku AND i.cart_line_id = c.line_id
                SET c.quantity = c.quantity - i.quantity WHERE c.buyer_id = ? AND i.order_id = ?
                """, buyer, order);
    }

    private static boolean isListed(Product product, String size, String color) {
        return product.sizes().stream().anyMatch(option -> size.equals(option.size()))
                && product.colors().stream().anyMatch(option -> color.equals(option.name()));
    }

    private record Line(String sku, int quantity, String id) {}
}
