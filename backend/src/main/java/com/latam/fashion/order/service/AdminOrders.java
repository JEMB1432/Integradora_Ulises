package com.latam.fashion.order.service;

import com.latam.fashion.admin.AdminAudit;
import com.latam.fashion.api.InvalidFieldException;
import com.latam.fashion.api.OrderConflict;
import com.latam.fashion.order.dto.OrderViews.AdminOrder;
import com.latam.fashion.order.dto.OrderViews.StatusUpdate;
import com.latam.fashion.order.model.Order;
import com.latam.fashion.order.model.Payment;
import com.latam.fashion.order.model.Shipping;
import com.latam.fashion.order.repository.OrderRepository;
import com.latam.fashion.order.repository.PaymentRepository;
import com.latam.fashion.order.repository.ShippingRepository;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AdminOrders {
    private static final int PAGE_SIZE = 50;
    private final OrderRepository orders;
    private final PaymentRepository payments;
    private final ShippingRepository shipments;
    private final OrderEvents events;
    private final OrderService checkout;
    private final OrderCosts costs;
    private final PaymentIncidents incidents;

    public AdminOrders(OrderRepository orders, PaymentRepository payments, ShippingRepository shipments,
                       OrderEvents events, OrderService checkout, OrderCosts costs, PaymentIncidents incidents) {
        this.orders = orders;
        this.payments = payments;
        this.shipments = shipments;
        this.events = events;
        this.checkout = checkout;
        this.costs = costs;
        this.incidents = incidents;
    }

    @Transactional(readOnly = true)
    public List<AdminOrder> list(int page) {
        return orders.findAll(PageRequest.of(page, PAGE_SIZE, Sort.by(Sort.Direction.DESC, "createdAt", "id")))
                .map(this::view).getContent();
    }

    @Transactional(readOnly = true)
    public List<AdminOrder> search(String email, int page) {
        String normalized = OrderTracking.normalizeEmail(email);
        return orders.findByCustomerEmailOrderByCreatedAtDesc(normalized,
                        PageRequest.of(page, PAGE_SIZE, Sort.by(Sort.Direction.DESC, "id")))
                .stream().filter(order -> normalized.equals(OrderTracking.normalizeEmail(order.getCustomerEmail())))
                .map(this::view).toList();
    }

    @Transactional
    public AdminOrder updateReturnNotes(String number, String notes) {
        Order order = orders.lockByNumber(number.strip().toUpperCase(Locale.ROOT))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (!List.of("SHIPPED", "DELIVERED").contains(order.getStatus())) {
            throw OrderConflict.ORDER_STATUS_CONFLICT.failure();
        }
        order.setReturnNotes(notes.strip());
        AdminAudit.record("order_return_notes_updated", order.getId().toString(), "notesUpdated=true");
        return view(order);
    }

    @Transactional
    public AdminOrder update(String number, StatusUpdate input) {
        Order order = orders.lockByNumber(number.strip().toUpperCase(Locale.ROOT))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        var payment = payments.findByOrder_Id(order.getId()).orElse(null);
        boolean verified = canFulfill(order, payment);
        Shipping shipping = shipments.findByOrder_Id(order.getId()).orElse(null);
        String next = input.status();
        String carrier = optionalText(input.courier());
        String tracking = optionalText(input.trackingNumber());
        if ((carrier == null) != (tracking == null)) {
            throw new InvalidFieldException("trackingNumber", "Indica la paquetería y el número de guía juntos.");
        }
        if (carrier == null && shipping != null) {
            carrier = optionalText(shipping.getCarrier());
            tracking = optionalText(shipping.getTrackingNumber());
        }
        boolean statusChanged = !next.equals(order.getStatus());
        boolean guideChanged = carrier != null && (shipping == null || !Objects.equals(shipping.getCarrier(), carrier)
                || !Objects.equals(shipping.getTrackingNumber(), tracking));
        if (!allowed(order.getStatus(), verified).contains(next)) {
            if (verified && "DELIVERED".equals(next) && !statusChanged && !guideChanged) {
                return view(order, shipping, payment, true);
            }
            throw OrderConflict.ORDER_STATUS_CONFLICT.failure();
        }
        if (List.of("SHIPPED", "DELIVERED").contains(next) && (carrier == null || tracking == null)) {
            throw new InvalidFieldException("trackingNumber", "Registra una guía real y su paquetería antes de enviar.");
        }

        if (statusChanged || guideChanged) {
            AdminAudit.record("order_updated", order.getId().toString(), "from=" + order.getStatus()
                    + ",to=" + next + ",guideUpdated=" + guideChanged);
            var now = LocalDateTime.now(ZoneOffset.UTC);
            if (carrier != null) {
                if (shipping == null) {
                    shipping = new Shipping();
                    shipping.setOrder(order);
                }
                shipping.setCarrier(carrier);
                shipping.setTrackingNumber(tracking);
                shipping.setStatus(next);
                shipping.setUpdatedAt(now);
                shipments.save(shipping);
            }
            order.setStatus(next);
            String note = statusChanged ? switch (next) {
                case "PREPARING" -> "El pedido está en preparación.";
                case "SHIPPED" -> "El pedido se entregó a la paquetería.";
                default -> "Se registró la entrega del pedido.";
            } : "La guía de envío se actualizó.";
            events.append(order, next, now, note, shipping, statusChanged || "SHIPPED".equals(next));
        }
        return view(order, shipping, payment, verified);
    }

    private AdminOrder view(Order order) {
        var payment = payments.findByOrder_Id(order.getId()).orElse(null);
        return view(order, shipments.findByOrder_Id(order.getId()).orElse(null), payment,
                canFulfill(order, payment));
    }

    private boolean canFulfill(Order order, Payment payment) {
        return verifiedPayment(order, payment) && !incidents.blocksShipment(order, payment);
    }

    private AdminOrder view(Order order, Shipping shipping, Payment payment, boolean verified) {
        var snapshot = order.getCheckoutSnapshot() == null ? null : checkout.snapshot(order);
        return new AdminOrder(order.getOrderNumber(),
                order.getCreatedAt() == null ? null : order.getCreatedAt().toInstant(ZoneOffset.UTC),
                OrderEvents.statusLabel(order.getStatus()), order.getCustomerEmail(),
                snapshot == null ? null : snapshot.name(), snapshot == null ? null : snapshot.address(),
                order.getDestinationCountry(), order.getTotalAmount(), order.getShippingCost(),
                snapshot == null ? (payment == null ? null : payment.getGateway()) : snapshot.paymentMethod(),
                shipping == null ? null : shipping.getCarrier(), shipping == null ? null : shipping.getTrackingNumber(),
                verified, allowed(order.getStatus(), verified), order.getDisplayedCurrency(), order.getExchangeRate(),
                order.getExchangeRateMargin(), costs.forOrder(order, payment), order.getReturnNotes());
    }

    private static boolean verifiedPayment(Order order, Payment payment) {
        return order.getCheckoutSnapshot() != null && payment != null && "APPROVED".equals(payment.getStatus());
    }

    private static List<String> allowed(String current, boolean verified) {
        if (!verified) return List.of();
        return switch (current) {
            case "PAID" -> List.of("PREPARING");
            case "PREPARING" -> List.of("PREPARING", "SHIPPED");
            case "SHIPPED" -> List.of("SHIPPED", "DELIVERED");
            default -> List.of();
        };
    }

    private static String optionalText(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }
}
