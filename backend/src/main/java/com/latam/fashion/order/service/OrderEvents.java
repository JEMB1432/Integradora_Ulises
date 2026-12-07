package com.latam.fashion.order.service;

import com.latam.fashion.api.StorefrontDto.TimelineEvent;
import com.latam.fashion.order.model.Order;
import com.latam.fashion.order.model.Shipping;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class OrderEvents {
    private final JdbcTemplate jdbc;

    public OrderEvents(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void append(Order order, String status, LocalDateTime now, String note) {
        append(order, status, now, note, null, true);
    }

    void append(Order order, String status, LocalDateTime now, String note, Shipping shipping, boolean notify) {
        jdbc.update("INSERT INTO order_events (order_id, status, occurred_at, note) VALUES (?, ?, ?, ?)",
                order.getId(), status, now, note);
        if (!notify) return;
        String title = switch (status) {
            case "PAID" -> "Pago confirmado";
            case "PREPARING" -> "Pedido en preparación";
            case "SHIPPED" -> "Pedido enviado";
            case "DELIVERED" -> "Pedido entregado";
            case "FAILED_EXPIRED" -> "Reserva vencida";
            default -> null;
        };
        if (title == null) return;
        String message = note + "\n\nPedido " + order.getOrderNumber();
        if ("PAID".equals(status)) {
            message += "\nTotal pagado: $" + order.getTotalAmount().toPlainString() + " MXN.";
            message += "\nAviso DAP: la estimación de aduana es de $" + order.getEstimatedTax().toPlainString()
                    + " MXN. Es orientativa. La paquetería puede cobrar los cargos aplicables al recibir.";
        }
        if ("SHIPPED".equals(status) && shipping != null) {
            message += "\nPaquetería: " + shipping.getCarrier() + "\nGuía: " + shipping.getTrackingNumber();
        }
        jdbc.update("""
                INSERT INTO order_mail_outbox (event_key, order_id, recipient, subject, message, next_attempt_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """, UUID.randomUUID().toString(), order.getId(), order.getCustomerEmail(),
                title + " · " + order.getOrderNumber(), message, now, now);
    }

    public List<TimelineEvent> timeline(Order order) {
        var events = new ArrayList<TimelineEvent>();
        if (order.getCreatedAt() != null) {
            boolean checkout = order.getCheckoutSnapshot() != null;
            events.add(new TimelineEvent(checkout ? "Pendiente de pago" : "Pedido registrado",
                    order.getCreatedAt().toInstant(ZoneOffset.UTC), null,
                    checkout ? "Inventario reservado." : "Se registró el pedido."));
        }
        events.addAll(jdbc.query("""
                SELECT status, occurred_at, note FROM order_events
                WHERE order_id = ? ORDER BY occurred_at, id
                """, (row, index) -> new TimelineEvent(statusLabel(row.getString("status")),
                row.getObject("occurred_at", LocalDateTime.class).toInstant(ZoneOffset.UTC), null,
                row.getString("note")), order.getId()));
        return List.copyOf(events);
    }

    static String statusLabel(String status) {
        return switch (status) {
            case "PAID" -> "Pagado";
            case "PREPARING" -> "En preparación";
            case "SHIPPED" -> "Enviado";
            case "DELIVERED" -> "Entregado";
            case "FAILED_EXPIRED", "CANCELLED" -> "Cancelado";
            default -> "Pendiente de pago";
        };
    }
}
