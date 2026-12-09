package com.latam.fashion.order.service;

import com.latam.fashion.catalog.Inventory;
import com.latam.fashion.buyer.BuyerCart;
import com.latam.fashion.order.model.Order;
import com.latam.fashion.order.model.Payment;
import com.latam.fashion.order.model.StockReservation.State;
import com.latam.fashion.order.repository.OrderRepository;
import com.latam.fashion.order.repository.PaymentRepository;
import com.latam.fashion.order.repository.StockReservationRepository;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReservationService {
    private final PaymentIncidents incidents;
    private final OrderRepository orders;
    private final StockReservationRepository reservations;
    private final PaymentRepository payments;
    private final Inventory inventory;
    private final OrderService checkout;
    private final OrderEvents events;
    private final BuyerCart buyerCart;

    public ReservationService(OrderRepository orders, StockReservationRepository reservations, PaymentRepository payments,
                              Inventory inventory, OrderService checkout, OrderEvents events,
                              PaymentIncidents incidents, BuyerCart buyerCart) {
        this.orders = orders;
        this.reservations = reservations;
        this.payments = payments;
        this.inventory = inventory;
        this.checkout = checkout;
        this.events = events;
        this.incidents = incidents;
        this.buyerCart = buyerCart;
    }

    @Transactional
    public void expire(Long orderId, LocalDateTime now) {
        orders.lockById(orderId).filter(order -> pending(order) && !order.getReservationExpiresAt().isAfter(now))
                .ifPresent(order -> release(order, now));
    }

    // Only a server-side adapter that has verified a captured payment may call this method.
    @Transactional
    public PaymentOutcome confirmVerifiedPayment(VerifiedPayment payment) {
        Order order = orders.lockByNumber(payment.orderNumber()).orElseThrow();
        if (order.getCheckoutSnapshot() == null || !"MXN".equals(payment.currency())
                || order.getTotalAmount().compareTo(payment.amount()) != 0
                || !checkout.snapshot(order).paymentMethod().equals(payment.gateway())) {
            throw new IllegalArgumentException("El pago verificado no coincide con la referencia, método o importe.");
        }
        var recorded = payments.findByGatewayAndGatewayPaymentId(payment.gateway(), payment.paymentId());
        if (recorded.isPresent()) {
            var existing = recorded.get();
            if (!existing.getOrder().getId().equals(order.getId()) || !existing.getGateway().equals(payment.gateway())) {
                throw new IllegalArgumentException("La referencia del pago pertenece a otro pedido.");
            }
            return PaymentOutcome.CONFIRMED;
        }

        var now = LocalDateTime.now(ZoneOffset.UTC);
        if (!pending(order) || !order.getReservationExpiresAt().isAfter(now)) {
            if (pending(order)) release(order, now);
            String reason = "FAILED_EXPIRED".equals(order.getStatus()) ? "PAYMENT_AFTER_EXPIRATION" : "SECOND_APPROVED_PAYMENT";
            incidents.record(order, payment.gateway(), payment.paymentId(), payment.amount(), reason, now);
            return PaymentOutcome.RECONCILIATION_REQUIRED;
        }

        var held = reservations.findByOrderIdAndStateOrderBySku(order.getId(), State.ACTIVE);
        if (held.isEmpty()) throw new IllegalStateException("El pedido pendiente no tiene reservas activas.");
        held.forEach(reservation -> reservation.setState(State.CONFIRMED));
        var captured = new Payment();
        captured.setOrder(order);
        captured.setGateway(payment.gateway());
        captured.setGatewayPaymentId(payment.paymentId());
        captured.setAmount(payment.amount());
        captured.setCurrency(payment.currency());
        captured.setStatus("APPROVED");
        captured.setCreatedAt(now);
        payments.save(captured);
        order.setStatus("PAID");
        if (order.getBuyerId() != null) buyerCart.clearPaidLines(order.getBuyerId(), order.getId());
        events.append(order, "PAID", now, "Se confirmó el pago del pedido.");
        return PaymentOutcome.CONFIRMED;
    }

    private boolean pending(Order order) {
        return "PENDING_PAYMENT".equals(order.getStatus()) && order.getReservationExpiresAt() != null;
    }

    private void release(Order order, LocalDateTime now) {
        for (var reservation : reservations.findByOrderIdAndStateOrderBySku(order.getId(), State.ACTIVE)) {
            inventory.release(reservation.getSku(), reservation.getQuantity());
            reservation.setState(State.RELEASED);
        }
        order.setStatus("FAILED_EXPIRED");
        events.append(order, "FAILED_EXPIRED", now, "Venció la reserva de inventario.");
    }

    public record VerifiedPayment(String orderNumber, String gateway, String paymentId, BigDecimal amount, String currency) {}
    public enum PaymentOutcome { CONFIRMED, RECONCILIATION_REQUIRED }
}
