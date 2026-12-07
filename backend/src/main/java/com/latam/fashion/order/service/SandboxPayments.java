package com.latam.fashion.order.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.latam.fashion.api.StorefrontDto;
import com.latam.fashion.api.RateLimited;
import com.latam.fashion.security.RequestQuota;
import com.latam.fashion.order.model.Order;
import com.latam.fashion.order.repository.OrderRepository;
import jakarta.validation.constraints.Pattern;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Set;
import java.util.HexFormat;
import java.security.SecureRandom;

import static com.latam.fashion.order.service.GatewayHttp.*;

@Service
@EnableConfigurationProperties(PaymentSettings.class)
public class SandboxPayments {
    private static final String MP = "mercadopago";
    private static final String PP = "paypal";
    private static final Set<String> PAYPAL_CAPTURE_EVENTS = Set.of(
            "PAYMENT.CAPTURE.COMPLETED", "PAYMENT.CAPTURE.PENDING", "PAYMENT.CAPTURE.DENIED",
            "PAYMENT.CAPTURE.REFUNDED", "PAYMENT.CAPTURE.REVERSED");
    private final OrderRepository orders;
    private final OrderService checkout;
    private final ReservationService reservations;
    private final JdbcTemplate jdbc;
    private final MercadoPagoSandbox mercadoPago;
    private final PayPalSandbox paypal;
    private final PaymentIncidents incidents;
    private final PaymentSettings settings;
    private final boolean dev;
    private final TransactionTemplate transaction;
    private final SecureRandom random = new SecureRandom();
    private final RequestQuota webhookBudget = new RequestQuota(java.time.Duration.ofMinutes(1), 240);

    SandboxPayments(OrderRepository orders, OrderService checkout, ReservationService reservations, JdbcTemplate jdbc,
                    MercadoPagoSandbox mercadoPago, PayPalSandbox paypal, PaymentIncidents incidents,
                    PlatformTransactionManager transactionManager, PaymentSettings settings,
                    org.springframework.core.env.Environment environment) {
        this.orders = orders;
        this.checkout = checkout;
        this.reservations = reservations;
        this.jdbc = jdbc;
        this.mercadoPago = mercadoPago;
        this.paypal = paypal;
        this.incidents = incidents;
        this.settings = settings;
        this.dev = environment.matchesProfiles("dev");
        this.transaction = new TransactionTemplate(transactionManager);
    }

    public record Access(@Pattern(regexp = "AURA-[0-9]{4}-[A-F0-9]{32}") String orderNumber,
                         @Pattern(regexp = "[A-Za-z0-9_-]{16,100}") String idempotencyKey,
                         @Pattern(regexp = "[A-Za-z0-9_-]{1,191}") String providerId,
                         @Pattern(regexp = "[a-f0-9]{64}") String returnToken) {
        public Access(String orderNumber, String idempotencyKey, String providerId) {
            this(orderNumber, idempotencyKey, providerId, null);
        }
    }
    public record Redirect(String approvalUrl, Instant reservationExpiresAt, String returnToken) {}
    public record Status(StorefrontDto.Order order, String paymentStatus, boolean paymentUnderReview) {}

    public Redirect start(Access access) {
        var work = transaction.execute(tx -> prepareStart(access));
        var expiration = work.order().getReservationExpiresAt().toInstant(ZoneOffset.UTC);
        if (work.session() != null) return new Redirect(work.session().approvalUrl(), expiration, work.token());

        try {
            Checkout session = MP.equals(work.gateway()) ? mercadoPago.start(work.order(), work.token())
                    : paypal.start(work.order(), work.token());
            transaction.executeWithoutResult(tx -> {
                var order = orders.lockById(work.order().getId()).orElseThrow();
                if (!active(order)) throw inactive();
                int released = releaseStart(work);
                if (released != 1) throw startInProgress();
                jdbc.update("""
                        INSERT INTO payment_checkouts (order_id, gateway, provider_order_id, approval_url)
                        VALUES (?, ?, ?, ?)
                        """, order.getId(), work.gateway(), session.id(), session.approvalUrl());
            });
            return new Redirect(session.approvalUrl(), expiration, work.token());
        } catch (RuntimeException failure) {
            try {
                releaseStart(work);
            } catch (RuntimeException releaseFailure) {
                failure.addSuppressed(releaseFailure);
            }
            throw failure;
        }
    }

    private record StartWork(Order order, String gateway, Checkout session, String token, LocalDateTime lease) {}

    private StartWork prepareStart(Access access) {
        Order order = authorized(access);
        if (!active(order)) throw inactive();
        String gateway = checkout.snapshot(order).paymentMethod();
        if (!dev && !settings.availableMethods().contains(gateway)) throw PaymentFailure.unavailable();
        Checkout session = session(order.getId(), gateway);
        if (session != null) return new StartWork(order, gateway, session, tokenFor(order), null);
        var current = now().truncatedTo(java.time.temporal.ChronoUnit.MICROS);
        var lease = current.plusSeconds(60);
        byte[] entropy = new byte[32];
        random.nextBytes(entropy);
        String token = HexFormat.of().formatHex(entropy);
        jdbc.update("""
                INSERT INTO payment_recovery (order_id, return_token, expires_at) VALUES (?, ?, ?)
                ON DUPLICATE KEY UPDATE order_id = payment_recovery.order_id
                """, order.getId(), token, order.getReservationExpiresAt().plusHours(1));
        int claimed = jdbc.update("""
                UPDATE payment_recovery SET start_lease_until = ?
                WHERE order_id = ? AND (start_lease_until IS NULL OR start_lease_until <= ?)
                """, lease, order.getId(), current);
        if (claimed != 1) throw startInProgress();
        return new StartWork(order, gateway, null, tokenFor(order), lease);
    }

    private String tokenFor(Order order) {
        return jdbc.query("SELECT return_token FROM payment_recovery WHERE order_id = ?",
                (row, index) -> row.getString(1), order.getId()).stream().findFirst().orElse(null);
    }

    private int releaseStart(StartWork work) {
        return jdbc.update("UPDATE payment_recovery SET start_lease_until = NULL WHERE order_id = ? AND start_lease_until = ?",
                work.order().getId(), work.lease());
    }

    private PaymentFailure inactive() {
        return new PaymentFailure(HttpStatus.CONFLICT, "RESERVATION_INACTIVE", "La reserva ya no está disponible para pago.");
    }

    private PaymentFailure startInProgress() {
        return new PaymentFailure(HttpStatus.CONFLICT, "PAYMENT_STARTING", "Estamos abriendo la pasarela. Intenta en unos segundos.");
    }

    public Status status(Access access, boolean reconcile) {
        if (reconcile) reconcileReturn(access);
        return transaction.execute(tx -> localStatus(authorized(access)));
    }

    private void reconcileReturn(Access access) {
        var order = transaction.execute(tx -> authorized(access));
        String gateway = checkout.snapshot(order).paymentMethod();
        Checkout session = session(order.getId(), gateway);
        if (session == null || access.providerId() == null) return;
        java.util.List<Attempt> attempts;
        if (PP.equals(gateway)) {
            if (!session.id().equals(access.providerId())) throw PaymentFailure.mismatch();
            attempts = capturePayPal(order, session.id());
        } else {
            attempts = java.util.List.of(mercadoPago.payment(access.providerId()));
        }
        transaction.executeWithoutResult(tx -> {
            var locked = orders.lockById(order.getId()).orElseThrow();
            attempts.forEach(payment -> observe(locked, gateway, payment));
        });
    }

    private Status localStatus(Order order) {
        reservations.expire(order.getId(), now());
        var latest = jdbc.query("""
                SELECT status FROM payment_attempts WHERE order_id = ?
                ORDER BY updated_at DESC, provider_payment_id DESC LIMIT 1
                """, (row, index) -> row.getString("status"), order.getId());
        return new Status(checkout.response(order, false), latest.isEmpty() ? null : latest.getFirst(), incidents.hasOpen(order));
    }

    public void mercadoPagoWebhook(JsonNode event, String paymentId, String signature, String requestId) {
        mercadoPago.verify(signature, requestId, paymentId);
        if (!"payment".equals(event.path("type").asText())) return;
        if (!paymentId.equals(event.path("data").path("id").asText())) throw PaymentFailure.signature();
        String eventId = id(event.path("id").asText());
        if (recordedEvent(MP, eventId)) return;
        consumeWebhookBudget(MP);
        var payment = mercadoPago.payment(paymentId);
        transaction.executeWithoutResult(tx -> {
            var order = orders.lockByNumber(payment.reference()).orElse(null);
            if (order != null && session(order.getId(), MP) != null && recordEvent(order, MP, eventId)) {
                observe(order, MP, payment);
            }
        });
    }

    public void paypalWebhook(JsonNode event, HttpHeaders headers) {
        paypal.verifyWebhook(event, headers);
        String type = event.path("event_type").asText();
        if (!PAYPAL_CAPTURE_EVENTS.contains(type)) return;
        String eventId = id(event.path("id").asText());
        if (recordedEvent(PP, eventId)) return;
        consumeWebhookBudget(PP);
        var resource = event.path("resource");
        boolean refund = "PAYMENT.CAPTURE.REFUNDED".equals(type);
        String captureId = refund ? refundCaptureId(resource) : id(resource.path("id").asText());
        var capture = paypal.captureDetails(captureId);
        if (!captureId.equals(capture.path("id").asText())) throw PaymentFailure.mismatch();
        String relatedOrder = capture.path("supplementary_data").path("related_ids").path("order_id").asText();
        String eventOrder = resource.path("supplementary_data").path("related_ids").path("order_id").asText();
        if (!eventOrder.isEmpty() && !relatedOrder.isEmpty() && !eventOrder.equals(relatedOrder)) throw PaymentFailure.mismatch();
        String providerId = id(relatedOrder.isEmpty() ? eventOrder : relatedOrder);
        var matches = jdbc.query("""
                SELECT order_id FROM payment_checkouts WHERE gateway = ? AND provider_order_id = ?
                """, (row, index) -> row.getLong("order_id"), PP, providerId);
        if (matches.isEmpty()) return;
        var order = orders.findById(matches.getFirst()).orElseThrow();
        paypal.verifyOrder(paypal.orderDetails(providerId), order, providerId);
        Attempt verified = paypal.attempt(capture, order);
        if (refund && !reversed(verified.status())) throw PaymentFailure.upstream();
        if ("PAYMENT.CAPTURE.REVERSED".equals(type) && !"REVERSED".equals(verified.status())) {
            verified = new Attempt(verified.id(), verified.reference(), verified.amount(), verified.currency(), "REVERSED");
        }
        Attempt payment = verified;
        transaction.executeWithoutResult(tx -> {
            var locked = orders.lockById(order.getId()).orElseThrow();
            if (recordEvent(locked, PP, eventId)) observe(locked, PP, payment);
        });
    }

    private boolean recordedEvent(String gateway, String eventId) {
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS (SELECT 1 FROM payment_webhook_events WHERE gateway = ? AND provider_event_id = ?)
                """, Boolean.class, gateway, eventId));
    }

    private void consumeWebhookBudget(String gateway) {
        long retry = webhookBudget.consume(gateway);
        if (retry > 0) throw new RateLimited(retry);
    }

    private String refundCaptureId(JsonNode resource) {
        String related = resource.path("supplementary_data").path("related_ids").path("capture_id").asText();
        if (!related.isEmpty()) return id(related);
        for (var link : resource.path("links")) {
            String href = link.path("href").asText();
            if ("up".equals(link.path("rel").asText())
                    && href.matches("https://api(?:-m)?\\.sandbox\\.paypal\\.com/v2/payments/captures/[A-Za-z0-9_-]{1,191}")) {
                return id(href.substring(href.lastIndexOf('/') + 1));
            }
        }
        throw PaymentFailure.mismatch();
    }

    private java.util.List<Attempt> capturePayPal(Order order, String providerId) {
        var details = paypal.orderDetails(providerId);
        var unit = paypal.verifyOrder(details, order, providerId);
        if ("APPROVED".equals(details.path("status").asText()) && active(order)) {
            var captured = paypal.capture(providerId, order);
            if (!providerId.equals(captured.path("id").asText())) throw PaymentFailure.mismatch();
            var capturedUnits = captured.path("purchase_units");
            if (capturedUnits.size() == 1 && order.getOrderNumber().equals(capturedUnits.get(0).path("reference_id").asText())) {
                unit = capturedUnits.get(0);
            } else {
                unit = paypal.verifyOrder(paypal.orderDetails(providerId), order, providerId);
            }
        }
        var attempts = new java.util.ArrayList<Attempt>();
        for (var payment : unit.path("payments").path("captures")) attempts.add(paypal.attempt(payment, order));
        return attempts;
    }

    private void observe(Order order, String gateway, Attempt payment) {
        if (!order.getOrderNumber().equals(payment.reference()) || !"MXN".equals(payment.currency())
                || order.getTotalAmount().compareTo(payment.amount()) != 0
                || !gateway.equals(checkout.snapshot(order).paymentMethod())) throw PaymentFailure.mismatch();

        var previous = jdbc.query("""
                SELECT order_id, status FROM payment_attempts
                WHERE gateway = ? AND provider_payment_id = ? FOR UPDATE
                """, (row, index) -> new Observation(row.getLong("order_id"), row.getString("status")), gateway, payment.id());
        String next = payment.status();
        if (previous.isEmpty()) {
            jdbc.update("""
                    INSERT INTO payment_attempts (gateway, provider_payment_id, order_id, status, updated_at)
                    VALUES (?, ?, ?, ?, ?)
                    """, gateway, payment.id(), order.getId(), next, now());
        } else {
            var recorded = previous.getFirst();
            if (recorded.orderId() != order.getId()) throw PaymentFailure.mismatch();
            if (recorded.status().equals(next) || "REVERSED".equals(recorded.status())
                    || (("APPROVED".equals(recorded.status()) || reversed(recorded.status())) && !reversed(next))
                    || "PENDING".equals(next)) return;
            jdbc.update("""
                    UPDATE payment_attempts SET status = ?, updated_at = ?
                    WHERE gateway = ? AND provider_payment_id = ?
                    """, next, now(), gateway, payment.id());
        }
        if ("APPROVED".equals(next)) {
            reservations.confirmVerifiedPayment(new ReservationService.VerifiedPayment(
                    order.getOrderNumber(), gateway, payment.id(), payment.amount(), payment.currency()));
        }
        if (reversed(next)) {
            incidents.record(order, gateway, payment.id(), payment.amount(),
                    "REVERSED".equals(next) ? "PAYMENT_REVERSED" : "PAYMENT_PARTIALLY_REVERSED", now());
        }
    }

    private boolean reversed(String status) {
        return "REVERSED".equals(status) || "PARTIALLY_REVERSED".equals(status);
    }

    private record Observation(long orderId, String status) {}

    private boolean recordEvent(Order order, String gateway, String eventId) {
        var existing = jdbc.query("""
                SELECT order_id FROM payment_webhook_events WHERE gateway = ? AND provider_event_id = ? FOR UPDATE
                """, (row, index) -> row.getLong(1), gateway, eventId);
        if (!existing.isEmpty()) {
            if (!existing.getFirst().equals(order.getId())) throw PaymentFailure.mismatch();
            return false;
        }
        jdbc.update("""
                INSERT INTO payment_webhook_events (gateway, provider_event_id, order_id, received_at)
                VALUES (?, ?, ?, ?)
                """, gateway, eventId, order.getId(), now());
        return true;
    }

    private Checkout session(long orderId, String gateway) {
        return jdbc.query("""
                SELECT provider_order_id, approval_url FROM payment_checkouts WHERE order_id = ? AND gateway = ?
                """, (row, index) -> new Checkout(row.getString(1), row.getString(2)), orderId, gateway)
                .stream().findFirst().orElse(null);
    }

    private Order authorized(Access access) {
        if (access.returnToken() != null) {
            var matches = jdbc.query("SELECT order_id FROM payment_recovery WHERE return_token = ? AND expires_at > ?",
                    (row, index) -> row.getLong(1), access.returnToken(), now());
            if (matches.isEmpty()) throw orderNotFound();
            return orders.lockById(matches.getFirst()).orElseThrow(this::orderNotFound);
        }
        if (access.orderNumber() == null || access.idempotencyKey() == null) throw orderNotFound();
        var order = orders.lockByNumber(access.orderNumber()).orElse(null);
        if (order == null || order.getCheckoutSnapshot() == null || order.getIdempotencyKey() == null
                || !order.getReservationExpiresAt().plusHours(1).isAfter(now())
                || !MessageDigest.isEqual(access.idempotencyKey().getBytes(StandardCharsets.UTF_8),
                        order.getIdempotencyKey().getBytes(StandardCharsets.UTF_8))) {
            throw orderNotFound();
        }
        return order;
    }

    private PaymentFailure orderNotFound() {
        return new PaymentFailure(HttpStatus.NOT_FOUND, "ORDER_NOT_FOUND", "No encontramos un pedido con esos datos.");
    }

    private boolean active(Order order) {
        return "PENDING_PAYMENT".equals(order.getStatus()) && order.getReservationExpiresAt().isAfter(now());
    }

    private LocalDateTime now() {
        return LocalDateTime.now(ZoneOffset.UTC);
    }
}
