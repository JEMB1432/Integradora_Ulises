package com.latam.fashion.order.service;

import com.latam.fashion.order.model.Order;
import com.latam.fashion.order.model.Payment;
import com.latam.fashion.order.repository.OrderRepository;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class PaymentIncidents {
    private static final org.slf4j.Logger LOG = LoggerFactory.getLogger(PaymentIncidents.class);
    private final JdbcTemplate jdbc;
    private final OrderRepository orders;

    public PaymentIncidents(JdbcTemplate jdbc, OrderRepository orders) {
        this.jdbc = jdbc;
        this.orders = orders;
    }

    void record(Order order, String gateway, String paymentId, BigDecimal amount, String reason, LocalDateTime now) {
        int created = jdbc.update("""
                INSERT INTO payment_reconciliation
                    (order_id, gateway, gateway_payment_id, amount_mxn, reason, recorded_at)
                VALUES (?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE recorded_at = payment_reconciliation.recorded_at
                """, order.getId(), gateway, paymentId, amount, reason, now);
        if (created == 1) LOG.warn("payment_incident reason={} gateway={}", reason, gateway);
    }

    boolean blocksShipment(Order order, Payment credited) {
        return hasOpen(order) || Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS (SELECT 1 FROM payment_attempts
                    WHERE order_id = ? AND gateway = ? AND provider_payment_id = ? AND status = 'REVERSED')
                """, Boolean.class, order.getId(), credited.getGateway(), credited.getGatewayPaymentId()));
    }

    boolean hasOpen(Order order) {
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS (SELECT 1 FROM payment_reconciliation WHERE order_id = ? AND status = 'OPEN')
                """, Boolean.class, order.getId()));
    }

    public List<Incident> list(int page) {
        return jdbc.query("""
                SELECT o.order_number, r.gateway, r.gateway_payment_id, r.amount_mxn, r.reason,
                       r.recorded_at, r.status, r.assigned_to, r.resolution, r.refund_reference
                FROM payment_reconciliation r JOIN orders o ON o.id = r.order_id
                ORDER BY r.status, r.recorded_at DESC, r.gateway, r.gateway_payment_id, r.reason
                LIMIT 50 OFFSET ?
                """, (row, index) -> new Incident(row.getString(1), row.getString(2), row.getString(3),
                row.getBigDecimal(4), row.getString(5), row.getTimestamp(6).toLocalDateTime(), row.getString(7),
                row.getString(8), row.getString(9), row.getString(10)), page * 50L);
    }

    @Transactional
    public void update(Change change, String actor) {
        var order = orders.lockByNumber(change.orderNumber())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        boolean resolving = change.resolution() != null && !change.resolution().isBlank();
        int changed = jdbc.update("""
                UPDATE payment_reconciliation SET assigned_to = ?, status = ?, resolved_at = ?,
                    resolution = ?, refund_reference = ?
                WHERE order_id = ? AND gateway = ? AND gateway_payment_id = ? AND reason = ? AND status = 'OPEN'
                """, actor, resolving ? "RESOLVED" : "OPEN", resolving ? LocalDateTime.now(ZoneOffset.UTC) : null,
                resolving ? change.resolution().strip() : null, resolving ? change.refundReference() : null,
                order.getId(), change.gateway(), change.paymentId(), change.reason());
        if (changed != 1) throw new ResponseStatusException(HttpStatus.CONFLICT, "La incidencia ya se resolvió o no existe.");
        LOG.info("payment_incident_updated actor={} entity={} reason={} resolved={}", actor, order.getId(),
                change.reason(), resolving);
    }

    public record Incident(String orderNumber, String gateway, String paymentId, BigDecimal amountMxn, String reason,
                           LocalDateTime recordedAt, String status, String assignedTo, String resolution,
                           String refundReference) {}

    public record Change(@NotBlank @Size(max = 50) String orderNumber,
                         @NotBlank @Pattern(regexp = "mercadopago|paypal") String gateway,
                         @NotBlank @Pattern(regexp = "[A-Za-z0-9_-]{1,191}") String paymentId,
                         @NotBlank @Pattern(regexp = "[A-Z_]{1,50}") String reason,
                         @Size(max = 500) String resolution,
                         @Pattern(regexp = "[A-Za-z0-9_-]{1,191}") String refundReference) {}
}
