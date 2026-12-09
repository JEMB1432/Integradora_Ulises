package com.latam.fashion.order.service;

import com.latam.fashion.order.dto.OrderViews.Tracking;
import com.latam.fashion.order.model.Shipping;
import com.latam.fashion.order.repository.OrderRepository;
import com.latam.fashion.order.repository.ShippingRepository;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.ZoneOffset;
import java.util.Locale;
import java.util.Optional;
import java.util.List;
import java.time.Instant;
import java.math.BigDecimal;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OrderTracking {
    private final OrderRepository orders;
    private final ShippingRepository shipments;
    private final OrderEvents events;

    public OrderTracking(OrderRepository orders, ShippingRepository shipments, OrderEvents events) {
        this.orders = orders;
        this.shipments = shipments;
        this.events = events;
    }

    @Transactional(readOnly = true)
    public Optional<Tracking> lookup(String number, String email) {
        return orders.findByOrderNumber(number)
                .filter(order -> MessageDigest.isEqual(
                        normalizeEmail(order.getCustomerEmail()).getBytes(StandardCharsets.UTF_8),
                        normalizeEmail(email).getBytes(StandardCharsets.UTF_8)))
                .map(this::tracking);
    }

    @Transactional(readOnly = true)
    public List<Purchase> purchases(long buyer, int page) {
        return orders.findByBuyerIdOrderByCreatedAtDescIdDesc(buyer, PageRequest.of(page, 20)).stream()
                .map(order -> new Purchase(tracking(order), instant(order.getCreatedAt()), order.getTotalAmount(),
                        order.getItems().stream().map(line -> new PurchaseItem(line.getProductNameCopy(), line.getQuantity())).toList()))
                .toList();
    }

    private Tracking tracking(com.latam.fashion.order.model.Order order) {
        var shipping = shipments.findByOrder_Id(order.getId());
        return new Tracking(order.getOrderNumber(), OrderEvents.statusLabel(order.getStatus()),
                shipping.map(Shipping::getCarrier).orElse(null), shipping.map(Shipping::getTrackingNumber).orElse(null),
                instant(order.getReservationExpiresAt()), "FAILED_EXPIRED".equals(order.getStatus()) ? "FAILED_EXPIRED" : null,
                events.timeline(order));
    }

    private static Instant instant(java.time.LocalDateTime date) { return date == null ? null : date.toInstant(ZoneOffset.UTC); }
    public record Purchase(Tracking tracking, Instant createdAt, BigDecimal totalMxn, List<PurchaseItem> items) {}
    public record PurchaseItem(String name, int quantity) {}

    static String normalizeEmail(String value) {
        return value.strip().toLowerCase(Locale.ROOT);
    }
}
