package com.latam.fashion.order.service;

import com.latam.fashion.order.dto.Checkout.Quote;
import com.latam.fashion.order.model.Order;
import com.latam.fashion.order.model.Payment;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.HashMap;
import java.util.Map;
import java.sql.ResultSet;
import java.sql.SQLException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class OrderCosts {
    private final JdbcTemplate jdbc;
    private final NamedParameterJdbcTemplate namedJdbc;
    private final Map<String, Fee> fees;

    OrderCosts(JdbcTemplate jdbc, NamedParameterJdbcTemplate namedJdbc,
               @Value("${quickui.costs.paypal-percent:}") BigDecimal paypalPercent,
               @Value("${quickui.costs.paypal-fixed:}") BigDecimal paypalFixed,
               @Value("${quickui.costs.mercadopago-percent:}") BigDecimal mercadoPagoPercent,
               @Value("${quickui.costs.mercadopago-fixed:}") BigDecimal mercadoPagoFixed) {
        this.jdbc = jdbc;
        this.namedJdbc = namedJdbc;
        this.fees = Map.of("paypal", new Fee(paypalPercent, paypalFixed),
                "mercadopago", new Fee(mercadoPagoPercent, mercadoPagoFixed));
    }

    public Map<String, BigDecimal> unitCosts() {
        return jdbc.query("SELECT product_id, unit_cost_mxn FROM product_costs", this::readCosts);
    }

    private Map<String, BigDecimal> readCosts(ResultSet rows) throws SQLException {
        var costs = new HashMap<String, BigDecimal>();
        while (rows.next()) costs.put(rows.getString(1), rows.getBigDecimal(2));
        return costs;
    }

    public void updateUnitCost(String productId, BigDecimal unitCost) {
        if (unitCost == null) {
            jdbc.update("DELETE FROM product_costs WHERE product_id = ?", productId);
            return;
        }
        jdbc.update("""
                INSERT INTO product_costs (product_id, unit_cost_mxn) VALUES (?, ?)
                ON DUPLICATE KEY UPDATE unit_cost_mxn = ?
                """, productId, unitCost, unitCost);
    }

    void snapshot(Order order, Quote quote, String gateway) {
        var products = quote.items().stream().map(item -> item.productId()).distinct().toList();
        var unitCosts = namedJdbc.query("""
                SELECT product_id, unit_cost_mxn FROM product_costs WHERE product_id IN (:products)
                """, Map.of("products", products), this::readCosts);
        boolean complete = quote.items().stream().allMatch(item -> unitCosts.containsKey(item.productId()));
        var merchandise = complete ? quote.items().stream()
                .map(item -> unitCosts.get(item.productId()).multiply(BigDecimal.valueOf(item.quantity())))
                .reduce(BigDecimal.ZERO, BigDecimal::add) : null;
        var fee = fees.get(gateway);
        BigDecimal estimate = fee.percent() == null || fee.fixed() == null ? null : quote.totalMxn()
                .multiply(fee.percent().movePointLeft(2)).add(fee.fixed()).setScale(2, RoundingMode.HALF_UP);
        jdbc.update("""
                INSERT INTO order_costs
                    (order_id, gateway_fee_mxn, conversion_cost_mxn, shipping_cost_mxn, merchandise_cost_mxn)
                VALUES (?, ?, ?, ?, ?)
                """, order.getId(), estimate, BigDecimal.ZERO, quote.country().shippingMxn(), merchandise);
    }

    public Breakdown forOrder(Order order, Payment payment) {
        return jdbc.query("""
                SELECT gateway_fee_mxn, conversion_cost_mxn, shipping_cost_mxn, merchandise_cost_mxn
                FROM order_costs WHERE order_id = ?
                """, (row, index) -> {
            var fee = payment != null && payment.getEstimatedFee() != null ? payment.getEstimatedFee() : row.getBigDecimal(1);
            var conversion = row.getBigDecimal(2);
            var shipping = row.getBigDecimal(3);
            var merchandise = row.getBigDecimal(4);
            var margin = fee == null || merchandise == null ? null
                    : order.getTotalAmount().subtract(fee).subtract(conversion).subtract(shipping).subtract(merchandise);
            return new Breakdown(fee, conversion, shipping, merchandise, margin);
        }, order.getId()).stream().findFirst().orElse(null);
    }

    public record Breakdown(BigDecimal gatewayFeeMxn, BigDecimal conversionCostMxn, BigDecimal shippingCostMxn,
                            BigDecimal merchandiseCostMxn, BigDecimal netMarginMxn) {}

    private record Fee(BigDecimal percent, BigDecimal fixed) {
        private Fee {
            if ((percent != null && (percent.signum() < 0 || percent.compareTo(BigDecimal.valueOf(100)) > 0))
                    || (fixed != null && fixed.signum() < 0)) throw new IllegalArgumentException("Comisión inválida.");
        }
    }
}
