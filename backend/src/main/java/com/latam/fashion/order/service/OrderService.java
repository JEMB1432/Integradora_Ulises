package com.latam.fashion.order.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.latam.fashion.api.OrderConflict;
import com.latam.fashion.api.RateLimited;
import com.latam.fashion.api.StorefrontDto;
import com.latam.fashion.api.StorefrontDto.CartItem;
import com.latam.fashion.catalog.Inventory;
import com.latam.fashion.buyer.BuyerAccounts;
import com.latam.fashion.buyer.BuyerCart;
import com.latam.fashion.order.dto.Checkout.Country;
import com.latam.fashion.order.dto.Checkout.OrderRequest;
import com.latam.fashion.order.dto.Checkout.Quote;
import com.latam.fashion.order.dto.Checkout.Request;
import com.latam.fashion.order.model.Order;
import com.latam.fashion.order.model.OrderItem;
import com.latam.fashion.order.model.Payment;
import com.latam.fashion.order.model.Shipping;
import com.latam.fashion.order.model.StockReservation;
import com.latam.fashion.order.repository.OrderRepository;
import com.latam.fashion.order.repository.PaymentRepository;
import com.latam.fashion.order.repository.StockReservationRepository;
import com.latam.fashion.order.repository.ShippingRepository;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class OrderService {
    private final ReservationQuota reservationsByOrigin = new ReservationQuota();
    private final OrderRepository orders;
    private final StockReservationRepository reservations;
    private final PaymentRepository payments;
    private final ShippingRepository shipments;
    private final OrderEvents events;
    private final CheckoutPricing pricing;
    private final Inventory inventory;
    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;
    private final OrderCosts costs;
    private final BuyerCart buyerCart;
    private final TransactionTemplate write;
    private final TransactionTemplate read;

    public OrderService(OrderRepository orders, StockReservationRepository reservations, PaymentRepository payments,
                        ShippingRepository shipments, OrderEvents events, CheckoutPricing pricing,
                        Inventory inventory, JdbcTemplate jdbc, ObjectMapper mapper, OrderCosts costs,
                        PlatformTransactionManager transactionManager, BuyerCart buyerCart) {
        this.orders = orders;
        this.reservations = reservations;
        this.payments = payments;
        this.shipments = shipments;
        this.events = events;
        this.pricing = pricing;
        this.inventory = inventory;
        this.jdbc = jdbc;
        this.mapper = mapper;
        this.costs = costs;
        this.buyerCart = buyerCart;
        write = new TransactionTemplate(transactionManager);
        write.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        read = new TransactionTemplate(transactionManager);
        read.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        read.setReadOnly(true);
    }

    public StorefrontDto.Order createOrder(OrderRequest input) {
        return createOrder(input, null);
    }

    public StorefrontDto.Order createOrder(OrderRequest input, String origin) {
        return createOrder(input, origin, null);
    }

    public StorefrontDto.Order createOrder(OrderRequest input, String origin, BuyerAccounts.Account account) {
        Long buyer = account == null ? null : account.id();
        if (account != null) input = new OrderRequest(input.checkout().withEmail(account.email()),
                input.idempotencyKey(), input.quoteToken());
        String key = input.idempotencyKey();
        Request checkout = pricing.normalize(input.checkout());
        String fingerprint = pricing.fingerprint(new OrderRequest(checkout, key, input.quoteToken()));
        var existing = replay(key, fingerprint, buyer);
        if (existing.isPresent()) return existing.get();
        if (origin != null) {
            long retry = reservationsByOrigin.consume(origin, key, fingerprint);
            if (retry > 0) throw new RateLimited(retry);
        }

        Quote quote = pricing.quote(checkout, false);
        if (!quote.quoteToken().equals(input.quoteToken())) {
            return replay(key, fingerprint, buyer).orElseThrow(() -> new QuoteChanged(quote));
        }

        try {
            return write.execute(transaction -> create(checkout, key, fingerprint, quote, buyer));
        } catch (DataIntegrityViolationException exception) {
            return replay(key, fingerprint, buyer).orElseThrow(() -> exception);
        }
    }

    public List<String> deliveredVariants(String number, String email, String productId) {
        return read.execute(transaction -> orders.findByOrderNumber(number.strip().toUpperCase(java.util.Locale.ROOT))
                .filter(order -> "DELIVERED".equals(order.getStatus()))
                .filter(order -> OrderTracking.normalizeEmail(email)
                        .equals(OrderTracking.normalizeEmail(order.getCustomerEmail())))
                .map(order -> order.getItems().stream().flatMap(line -> {
                    if (line.getPresentationSnapshot() != null) {
                        CartItem item = parse(line.getPresentationSnapshot(), CartItem.class);
                        return productId.equals(item.productId()) ? java.util.stream.Stream.of(item.size() + " / " + item.color())
                                : java.util.stream.Stream.empty();
                    }
                    return inventory.bySku(line.getSku()).filter(item -> productId.equals(item.productId()))
                            .map(item -> item.size() + " / " + item.color()).stream();
                }).distinct().toList()).orElse(List.of()));
    }

    @org.springframework.transaction.annotation.Transactional(readOnly = true)
    public Optional<StorefrontDto.Order> resumeBuyerOrder(long buyer, String number) {
        return orders.findByBuyerIdAndOrderNumber(buyer, number)
                .filter(order -> "PENDING_PAYMENT".equals(order.getStatus()) && order.getReservationExpiresAt() != null
                        && order.getReservationExpiresAt().isAfter(LocalDateTime.now(ZoneOffset.UTC)))
                .map(this::response);
    }

    private Optional<StorefrontDto.Order> replay(String key, String fingerprint, Long buyer) {
        return read.execute(transaction -> existingOrder(key, fingerprint, buyer));
    }

    private Optional<StorefrontDto.Order> existingOrder(String key, String fingerprint, Long buyer) {
        return orders.findByIdempotencyKey(key).map(order -> {
            if (!Objects.equals(buyer, order.getBuyerId()) || !fingerprint.equals(order.getRequestFingerprint())) {
                throw OrderConflict.IDEMPOTENCY_CONFLICT.failure();
            }
            return response(order);
        });
    }

    private StorefrontDto.Order create(Request checkout, String key, String fingerprint, Quote quote, Long buyer) {
        var now = LocalDateTime.now(ZoneOffset.UTC).truncatedTo(ChronoUnit.MICROS);
        Map<String, String> cartLines;
        if (buyer != null) {
            buyerCart.lockBuyer(buyer);
            var existing = existingOrder(key, fingerprint, buyer);
            if (existing.isPresent()) return existing.get();
            if (orders.existsByBuyerIdAndStatusAndReservationExpiresAtAfter(buyer, "PENDING_PAYMENT", now)) {
                throw OrderConflict.ACTIVE_ORDER.failure();
            }
            cartLines = buyerCart.captureLines(buyer, quote.items());
        } else {
            cartLines = Map.of();
        }
        var order = new Order();
        order.setOrderNumber("AURA-" + now.getYear() + "-" + UUID.randomUUID().toString().replace("-", "").toUpperCase(java.util.Locale.ROOT));
        order.setCreatedAt(now);
        order.setReservationExpiresAt(now.plusMinutes(15));
        order.setStatus("PENDING_PAYMENT");
        order.setIdempotencyKey(key);
        order.setRequestFingerprint(fingerprint);
        order.setCustomerEmail(checkout.customerEmail());
        order.setBuyerId(buyer);
        order.setDestinationCountry(quote.country().code());
        order.setDisplayedCurrency(quote.currencyUsed());
        order.setExchangeRate(quote.exchangeRateUsed());
        order.setExchangeRateMargin(quote.exchangeRateMargin());
        order.setSubtotal(quote.subtotalMxn());
        order.setShippingCost(quote.shippingMxn());
        order.setEstimatedTax(quote.dapEstimatedMxn());
        order.setTotalAmount(quote.totalMxn());
        var address = checkout.shippingAddress();
        order.setCheckoutSnapshot(json(new Snapshot(checkout.customerName(),
                new StorefrontDto.Address(quote.country().name(), address.street(), address.city(), address.postalCode(),
                        address.region(), address.phone()),
                checkout.paymentMethod(), quote.country())));
        order.setItems(quote.items().stream().map(item -> orderItem(order, item, cartLines.get(item.id()))).toList());

        // The unique insert claims the key before touching inventory.
        orders.saveAndFlush(order);
        costs.snapshot(order, quote);
        for (CartItem item : quote.items()) {
            if (!inventory.deduct(item.id(), item.quantity())) throw OrderConflict.STOCK_CONFLICT.failure();
            var reservation = new StockReservation();
            reservation.setOrderId(order.getId());
            reservation.setSku(item.id());
            reservation.setQuantity(item.quantity());
            reservation.setExpiresAt(order.getReservationExpiresAt());
            reservation.setState(StockReservation.State.ACTIVE);
            reservations.save(reservation);
        }

        jdbc.update("""
                INSERT INTO customers (email, name, created_at) VALUES (?, ?, ?)
                ON DUPLICATE KEY UPDATE email = customers.email
                """, checkout.customerEmail(), checkout.customerName(), now);
        return response(order);
    }

    private OrderItem orderItem(Order order, CartItem item, String cartLine) {
        var line = new OrderItem();
        line.setOrder(order);
        line.setSku(item.id());
        line.setProductNameCopy(item.productName());
        line.setUnitPriceCopy(item.priceMxn());
        line.setQuantity(item.quantity());
        line.setCartLineId(cartLine);
        line.setPresentationSnapshot(json(item));
        return line;
    }

    StorefrontDto.Order response(Order order) {
        return response(order, true);
    }

    StorefrontDto.Order response(Order order, boolean includeCreationKey) {
        Snapshot snapshot = snapshot(order);
        var date = order.getCreatedAt().toInstant(ZoneOffset.UTC);
        var expiration = order.getReservationExpiresAt().toInstant(ZoneOffset.UTC);
        var items = order.getItems().stream().map(item -> parse(item.getPresentationSnapshot(), CartItem.class))
                .sorted(java.util.Comparator.comparing(CartItem::id)).toList();
        String status = OrderEvents.statusLabel(order.getStatus());
        String paymentId = payments.findByOrder_Id(order.getId()).map(Payment::getGatewayPaymentId).orElse("");
        var shipping = shipments.findByOrder_Id(order.getId());
        boolean expired = "FAILED_EXPIRED".equals(order.getStatus());
        return new StorefrontDto.Order(order.getOrderNumber(), includeCreationKey ? order.getIdempotencyKey() : null,
                date, order.getCustomerEmail(),
                snapshot.name(), snapshot.address(), items, order.getSubtotal(), order.getShippingCost(), order.getEstimatedTax(),
                order.getTotalAmount(), order.getDisplayedCurrency(), order.getExchangeRate(), status, snapshot.paymentMethod(),
                paymentId, shipping.map(Shipping::getCarrier).orElse(null),
                shipping.map(Shipping::getTrackingNumber).orElse(null), events.timeline(order),
                null, expired ? "FAILED_EXPIRED" : null, expiration, order.getExchangeRateMargin());
    }

    Snapshot snapshot(Order order) {
        return parse(order.getCheckoutSnapshot(), Snapshot.class);
    }

    private <T> T parse(String json, Class<T> type) {
        try {
            return mapper.readValue(json, type);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("La copia del pedido no es válida.", ex);
        }
    }

    private String json(Object value) {
        try {
            return mapper.writeValueAsString(value);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("No se pudo guardar la copia del pedido.", ex);
        }
    }

    record Snapshot(String name, StorefrontDto.Address address, String paymentMethod, Country country) {}
}
