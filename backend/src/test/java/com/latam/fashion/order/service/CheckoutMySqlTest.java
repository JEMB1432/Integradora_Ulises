package com.latam.fashion.order.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.latam.fashion.api.OrderConflict;
import com.latam.fashion.api.StorefrontDto;
import com.latam.fashion.catalog.DynamoCatalog;
import com.latam.fashion.catalog.Inventory;
import com.latam.fashion.order.dto.Checkout.*;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.resttestclient.TestRestTemplate;
import org.springframework.boot.resttestclient.autoconfigure.AutoConfigureTestRestTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.*;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasItem;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@EnabledIfEnvironmentVariable(named = "RUN_MYSQL_CHECKOUT_TESTS", matches = "true")
@ActiveProfiles("dev")
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {"quickui.catalog.seed-demo=false", "quickui.checkout.expiration-interval-ms=3600000",
                "quickui.payments.mercado-pago-webhook-secret=local-webhook-test",
                "quickui.payments.paypal-merchant-id=TESTMERCHANT",
                "quickui.costs.paypal-percent=4", "quickui.costs.paypal-fixed=5",
                "server.address=127.0.0.1", "server.servlet.session.cookie.secure=true"})
@AutoConfigureMockMvc
@AutoConfigureTestRestTemplate
class CheckoutMySqlTest {
    @Autowired OrderService orders;
    @Autowired CheckoutPricing pricing;
    @Autowired Inventory inventory;
    @Autowired ReservationService reservations;
    @Autowired ReservationExpiration expiration;
    @Autowired ObjectMapper mapper;
    @Autowired JdbcTemplate jdbc;
    @Autowired MockMvc mvc;
    @Autowired TestRestTemplate http;
    @MockitoBean DynamoCatalog catalog;
    @MockitoSpyBean MercadoPagoSandbox mercadoPago;
    @MockitoSpyBean PayPalSandbox paypal;
    @Autowired SandboxPayments payments;

    @Test
    void mercadoPagoVerifiesSignatureAndAmountAndAppliesEventsOnce() throws Exception {
        var item = fixture("mp-payment", "1090", 1);
        var input = checkout("MX", item.line(1));
        var order = orders.createOrder(accepted(new Request(input.customerEmail(), input.customerName(),
                input.shippingAddress(), "mercadopago", input.items())));
        var access = new SandboxPayments.Access(order.orderNumber(), order.idempotencyKey(), null);
        doReturn(new GatewayHttp.Checkout("PREFERENCE-1", "https://sandbox.mercadopago.com.mx/checkout"))
                .when(mercadoPago).start(any(), any());
        assertThat(payments.start(access)).isEqualTo(payments.start(access));
        verify(mercadoPago, times(1)).start(any(), any());

        String requestId = "fixture-request";
        String timestamp = "1742505638683";
        var mac = javax.crypto.Mac.getInstance("HmacSHA256");
        var utf8 = java.nio.charset.StandardCharsets.UTF_8;
        mac.init(new javax.crypto.spec.SecretKeySpec("local-webhook-test".getBytes(utf8), "HmacSHA256"));
        String hash = java.util.HexFormat.of().formatHex(mac.doFinal(
                ("id:71391;request-id:" + requestId + ";ts:" + timestamp + ";").getBytes(utf8)));
        String signature = "ts=" + timestamp + ",v1=" + hash;
        var event = mapper.readTree("""
                {"id":"EVENT-1","type":"payment","data":{"id":"71391"}}
                """);

        assertThatThrownBy(() -> payments.mercadoPagoWebhook(event, "71391", signature, "other-request"))
                .isInstanceOf(PaymentFailure.class);
        verify(mercadoPago, never()).payment(any());
        doReturn(new GatewayHttp.Attempt("71391", order.orderNumber(), BigDecimal.ONE, "MXN", "APPROVED"))
                .when(mercadoPago).payment("71391");
        assertThatThrownBy(() -> payments.mercadoPagoWebhook(event, "71391", signature, requestId))
                .isInstanceOf(PaymentFailure.class);
        assertThat(payments.status(access, false).order().status()).isEqualTo("Pendiente de pago");

        doReturn(new GatewayHttp.Attempt("71391", order.orderNumber(), order.totalMxn(), "MXN", "REJECTED"))
                .when(mercadoPago).payment("71391");
        payments.mercadoPagoWebhook(event, "71391", signature, requestId);
        assertThat(payments.status(access, false).paymentStatus()).isEqualTo("REJECTED");
        doReturn(new GatewayHttp.Attempt("71391", order.orderNumber(), order.totalMxn(), "MXN", "APPROVED"))
                .when(mercadoPago).payment("71391");
        var approval = ((ObjectNode) event.deepCopy()).put("id", "EVENT-APPROVED");
        concurrent(4, () -> {
            payments.mercadoPagoWebhook(approval, "71391", signature, requestId);
            return null;
        });
        doReturn(new GatewayHttp.Attempt("71391", order.orderNumber(), order.totalMxn(), "MXN", "PENDING"))
                .when(mercadoPago).payment("71391");
        payments.mercadoPagoWebhook(event, "71391", signature, requestId);
        var result = payments.status(access, false);
        assertThat(result.order().status()).isEqualTo("Pagado");
        assertThat(result.order().paymentId()).isEqualTo("71391");
        assertThat(result.paymentStatus()).isEqualTo("APPROVED");
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM payment_webhook_events WHERE provider_event_id = 'EVENT-1'",
                Integer.class)).isEqualTo(1);
        assertThat(stock(item)).isZero();

        doReturn(new GatewayHttp.Attempt("71391", order.orderNumber(), order.totalMxn(), "MXN", "PARTIALLY_REVERSED"))
                .when(mercadoPago).payment("71391");
        payments.mercadoPagoWebhook(((ObjectNode) event.deepCopy()).put("id", "EVENT-REFUND"), "71391", signature, requestId);
        mvc.perform(put("/api/admin/orders/" + order.orderNumber() + "/status").with(user("operator").roles("ADMIN"))
                .with(csrf()).contentType("application/json").content("{\"status\":\"PREPARING\"}"))
                .andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("""
                SELECT COUNT(*) FROM payment_reconciliation WHERE gateway_payment_id = '71391'
                    AND reason = 'PAYMENT_PARTIALLY_REVERSED' AND status = 'OPEN'
                """, Integer.class)).isEqualTo(1);
    }

    @Test
    void paypalCapturesOnlyTheStoredOrderAfterBuyerApproval() throws Exception {
        var item = fixture("pp-payment", "1090", 1);
        var order = orders.createOrder(accepted(checkout("MX", item.line(1))));
        var access = new SandboxPayments.Access(order.orderNumber(), order.idempotencyKey(), "PAYPALORDER1");
        doReturn(new GatewayHttp.Checkout("PAYPALORDER1", "https://www.sandbox.paypal.com/checkoutnow"))
                .when(paypal).start(any(), any());
        var redirect = payments.start(access);
        var recovery = new SandboxPayments.Access(null, null, "PAYPALORDER1", redirect.returnToken());
        assertThat(payments.status(recovery, false).order().idempotencyKey()).isNull();
        var details = (ObjectNode) mapper.readTree("""
                {"id":"PAYPALORDER1","status":"CREATED","purchase_units":[{
                  "reference_id":"%s","custom_id":"%s","payee":{"merchant_id":"TESTMERCHANT"},
                  "amount":{"currency_code":"MXN","value":"%s"}
                }]}
                """.formatted(order.orderNumber(), order.orderNumber(), order.totalMxn()));
        doReturn(details).when(paypal).orderDetails("PAYPALORDER1");
        assertThat(payments.status(access, true).order().status()).isEqualTo("Pendiente de pago");
        assertThatThrownBy(() -> payments.status(
                new SandboxPayments.Access(order.orderNumber(), order.idempotencyKey(), "OTHERORDER"), true))
                .isInstanceOf(PaymentFailure.class);
        verify(paypal, never()).capture(any(), any());

        details.put("status", "APPROVED");
        var captured = mapper.readTree("""
                {"id":"PAYPALORDER1","purchase_units":[{
                  "reference_id":"%s","payments":{"captures":[{
                    "id":"CAPTURE1","status":"COMPLETED","amount":{"currency_code":"MXN","value":"%s"}
                  }]}
                }]}
                """.formatted(order.orderNumber(), order.totalMxn()));
        doReturn(captured).when(paypal).capture(eq("PAYPALORDER1"), any());
        mvc.perform(post("/api/payments/return").contentType("application/json").content(mapper.writeValueAsBytes(recovery)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.order.paymentId").value("CAPTURE1"))
                .andExpect(jsonPath("$.order.idempotencyKey").doesNotExist());
        assertThat(payments.status(access, true).order().status()).isEqualTo("Pagado");
        verify(paypal, times(1)).capture(eq("PAYPALORDER1"), any());
    }

    @Test
    void fiftyRequestsShareOneOrderAndConsolidateEquivalentLines() throws Exception {
        VariantFixture item = fixture("idem", "850", 2);
        var split = checkout("MX", item.line(1), item.line(1));
        var consolidated = checkout("México", item.line(2));
        var input = accepted(split);
        var equivalent = new OrderRequest(consolidated, input.idempotencyKey(), input.quoteToken());
        List<String> orderNumbers = concurrent(50, () -> orders.createOrder(equivalent, "192.0.2.1").orderNumber());

        assertThat(orderNumbers).containsOnly(orderNumbers.getFirst());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM orders WHERE idempotency_key = ?",
                Integer.class, input.idempotencyKey())).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM stock_reservations WHERE sku = ?",
                Integer.class, item.sku())).isEqualTo(1);
        assertThat(stock(item)).isZero();
        var changed = new OrderRequest(checkout("MX", item.line(1)), input.idempotencyKey(), input.quoteToken());
        assertThatThrownBy(() -> orders.createOrder(changed)).isInstanceOfSatisfying(OrderConflict.Failure.class,
                ex -> assertThat(ex.error().code()).isEqualTo("IDEMPOTENCY_CONFLICT"));
    }

    @Test
    void competitorsCannotBothReserveTheLastUnit() throws Exception {
        VariantFixture item = fixture("compete", "850", 1);
        var checkout = checkout("MX", item.line(1));
        var quote = pricing.quote(pricing.normalize(checkout), true);
        var outcomes = concurrent(2, () -> {
            try {
                orders.createOrder(new OrderRequest(checkout, key(), quote.quoteToken()));
                return "reserved";
            } catch (OrderConflict.Failure failure) {
                return failure.error().code();
            }
        });
        assertThat(outcomes).containsExactlyInAnyOrder("reserved", "STOCK_CONFLICT");
        assertThat(stock(item)).isZero();
    }

    @Test
    void failedSecondSkuRollsBackStockAndOrder() throws Exception {
        VariantFixture first = fixture("a-rollback", "500", 1);
        VariantFixture second = fixture("z-rollback", "500", 1);
        var input = accepted(checkout("MX", first.line(1), second.line(1)));
        jdbc.update("UPDATE inventory SET stock = 0 WHERE sku = ?", second.sku());
        assertThatThrownBy(() -> orders.createOrder(input)).isInstanceOfSatisfying(OrderConflict.Failure.class,
                ex -> assertThat(ex.error().code()).isEqualTo("STOCK_CONFLICT"));
        assertThat(stock(first)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM stock_reservations WHERE sku = ?", Integer.class, first.sku()))
                .isZero();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM orders WHERE idempotency_key = ?",
                Integer.class, input.idempotencyKey())).isZero();
    }

    @Test
    void schedulerReleasesOnceAndLatePaymentIsQuarantined() throws Exception {
        VariantFixture item = fixture("expired", "850", 1);
        var input = accepted(checkout("MX", item.line(1)));
        var created = orders.createOrder(input);
        jdbc.update("UPDATE orders SET reservation_expires_at = UTC_TIMESTAMP(6) - INTERVAL 1 SECOND WHERE order_number = ?",
                created.orderNumber());

        expiration.expire();
        expiration.expire();
        assertThat(stock(item)).isEqualTo(1);
        assertThat(orders.createOrder(input).cancellationReason()).isEqualTo("FAILED_EXPIRED");
        var late = payment(created);
        assertThat(reservations.confirmVerifiedPayment(late)).isEqualTo(ReservationService.PaymentOutcome.RECONCILIATION_REQUIRED);
        assertThat(reservations.confirmVerifiedPayment(late)).isEqualTo(ReservationService.PaymentOutcome.RECONCILIATION_REQUIRED);
        assertThat(stock(item)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM payment_reconciliation WHERE gateway_payment_id = ?",
                Integer.class, late.paymentId())).isEqualTo(1);
    }

    @Test
    void verifiedPaymentConfirmsTheSameReservationOnlyOnce() throws Exception {
        VariantFixture item = fixture("confirmed", "850", 1);
        var input = accepted(checkout("MX", item.line(1)));
        var created = orders.createOrder(input);
        var payment = payment(created);
        assertThat(reservations.confirmVerifiedPayment(payment)).isEqualTo(ReservationService.PaymentOutcome.CONFIRMED);
        assertThat(reservations.confirmVerifiedPayment(payment)).isEqualTo(ReservationService.PaymentOutcome.CONFIRMED);
        assertThat(orders.createOrder(input).status()).isEqualTo("Pagado");
        assertThat(stock(item)).isZero();
        assertThat(jdbc.queryForObject("SELECT state FROM stock_reservations WHERE sku = ?", String.class, item.sku()))
                .isEqualTo("CONFIRMED");
    }

    @Test
    void shippingThresholdInactiveCountryAndHistoricalRates() throws Exception {
        VariantFixture below = fixture("below", "999.99", 1);
        VariantFixture at = fixture("at", "1000", 1);
        var request = checkout("CO", below.line(1));
        var quote = pricing.quote(pricing.normalize(request), true);
        assertThat(quote.shippingMxn()).isEqualByComparingTo("280.00");
        assertThat(quote.dapEstimatedMxn()).isEqualByComparingTo("190");
        assertThat(pricing.quote(pricing.normalize(checkout("CO", at.line(1))), true).shippingMxn()).isZero();

        var input = new OrderRequest(request, key(), quote.quoteToken());
        var created = orders.createOrder(input);
        try {
            jdbc.update("UPDATE country_rates SET active = 0, shipping_mxn = 350 WHERE country_code = 'CO'");
            jdbc.update("UPDATE exchange_rates SET rate = 250 WHERE currency = 'COP'");
            mvc.perform(get("/api/config/checkout"))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.countries[?(@.code == 'CO')]").isEmpty());
            mvc.perform(post("/api/checkout/quote").contentType("application/json")
                            .content(mapper.writeValueAsBytes(request)))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.fields['shippingAddress.country']").isNotEmpty());
            var replay = orders.createOrder(input);
            assertThat(replay.totalMxn()).isEqualByComparingTo(created.totalMxn());
            assertThat(replay.exchangeRateUsed()).isEqualByComparingTo("208.5");
            assertThat(replay.exchangeRateMargin()).isEqualByComparingTo("0.035");
        } finally {
            jdbc.update("UPDATE country_rates SET active = 1, shipping_mxn = 280 WHERE country_code = 'CO'");
            jdbc.update("UPDATE exchange_rates SET rate = 208.5 WHERE currency = 'COP'");
        }
    }

    @Test
    void changedPriceReturnsReplacementQuoteBeforeTouchingStock() throws Exception {
        VariantFixture item = fixture("price", "850", 1);
        var input = accepted(checkout("MX", item.line(1)));
        stubProduct(item.productId(), "1050");

        var response = mvc.perform(post("/api/orders").contentType("application/json")
                        .content(mapper.writeValueAsBytes(input)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("QUOTE_CHANGED"))
                .andExpect(jsonPath("$.quote.totalMxn").value(1050))
                .andReturn().getResponse();
        assertThat(stock(item)).isEqualTo(1);
        String updatedToken = mapper.readTree(response.getContentAsByteArray()).at("/quote/quoteToken").asText();
        var updatedInput = new OrderRequest(input.checkout(), key(), updatedToken);
        mvc.perform(post("/api/orders").contentType("application/json")
                        .content(mapper.writeValueAsBytes(updatedInput)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("Pendiente de pago"))
                .andExpect(jsonPath("$.reservationExpiresAt").isNotEmpty())
                .andExpect(jsonPath("$.items[0].priceMxn").value(1050));
    }

    @Test
    void authenticatedFulfillmentPersistsGuidesAndEventsOnlyInOrder() throws Exception {
        var item = fixture("shipment", "850", 1);
        var created = orders.createOrder(accepted(checkout("MX", item.line(1))));
        String path = "/api/admin/orders/" + created.orderNumber() + "/status";
        String lookup = mapper.writeValueAsString(new com.latam.fashion.order.dto.OrderViews.Lookup(
                "  GUEST@example.TEST ", created.orderNumber()));
        String reviewPath = "/api/catalog/products/" + item.productId() + "/reviews";
        String review = mapper.writeValueAsString(java.util.Map.of("author", "Cliente", "email", "guest@example.test",
                "orderNumber", created.orderNumber(), "rating", 5, "text", "Buena calidad.\nLa recomiendo."));
        mvc.perform(post(reviewPath).contentType("application/json").content(review))
                .andExpect(status().isBadRequest());

        mvc.perform(put(path).with(user("operator").roles("ADMIN")).with(csrf()).contentType("application/json")
                        .content("{\"status\":\"PREPARING\"}"))
                .andExpect(status().isConflict());
        reservations.confirmVerifiedPayment(payment(created));
        mvc.perform(put(path).with(user("operator").roles("ADMIN")).with(csrf()).contentType("application/json")
                        .content("{\"status\":\"DELIVERED\"}"))
                .andExpect(status().isConflict());
        mvc.perform(put(path).with(user("operator").roles("ADMIN")).with(csrf()).contentType("application/json")
                        .content("{\"status\":\"PREPARING\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("En preparación"))
                .andExpect(jsonPath("$.trackingNumber").doesNotExist());
        mvc.perform(put(path).with(user("operator").roles("ADMIN")).with(csrf()).contentType("application/json")
                        .content("{\"status\":\"SHIPPED\"}"))
                .andExpect(status().isBadRequest());

        String shipping = "{\"status\":\"SHIPPED\",\"courier\":\"DHL\",\"trackingNumber\":\"GUIA-789\"}";
        for (int attempt = 0; attempt < 2; attempt++) {
            mvc.perform(put(path).with(user("operator").roles("ADMIN")).with(csrf())
                            .contentType("application/json").content(shipping))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.trackingNumber").value("GUIA-789"));
        }
        mvc.perform(put(path).with(user("operator").roles("ADMIN")).with(csrf()).contentType("application/json")
                        .content("{\"status\":\"DELIVERED\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("Entregado"));
        mvc.perform(post("/api/orders/lookup").contentType("application/json").content(lookup))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("Entregado"))
                .andExpect(jsonPath("$.courier").value("DHL"))
                .andExpect(jsonPath("$.trackingNumber").value("GUIA-789"))
                .andExpect(jsonPath("$.timeline[*].status",
                        contains("Pendiente de pago", "Pagado", "En preparación", "Enviado", "Entregado")))
                .andExpect(jsonPath("$.shippingAddress").doesNotExist()).andExpect(jsonPath("$.customerEmail").doesNotExist());
        mvc.perform(post("/api/admin/orders/search").with(user("operator").roles("ADMIN")).with(csrf())
                        .contentType("application/json").content("{\"email\":\"Guest@Example.test\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath(
                        "$[?(@.orderNumber == '" + created.orderNumber() + "')].customerEmail", hasItem("guest@example.test")));
        var mail = jdbc.queryForList("""
                SELECT o.subject, o.message, o.status FROM order_mail_outbox o
                JOIN orders ord ON ord.id = o.order_id WHERE ord.order_number = ? ORDER BY subject
                """, created.orderNumber());
        assertThat(mail).hasSize(4).allSatisfy(row -> assertThat(row.get("status")).isEqualTo("PENDING"));
        assertThat(mail.stream().map(row -> (String) row.get("message"))).anyMatch(message -> message.contains("Aviso DAP"))
                .anyMatch(message -> message.contains("DHL") && message.contains("GUIA-789"));

        var submitted = new java.util.concurrent.atomic.AtomicReference<StorefrontDto.Review>();
        doAnswer(call -> { submitted.set(call.getArgument(0)); return null; }).when(catalog).saveReview(any(), eq(true));
        when(catalog.review(eq(item.productId()), any())).thenAnswer(call -> Optional.ofNullable(submitted.get()));
        mvc.perform(post(reviewPath).contentType("application/json").content(review.replace("Buena calidad.", "<b>texto</b>")))
                .andExpect(status().isBadRequest());
        mvc.perform(post(reviewPath).contentType("application/json").content(review.replace("guest@example.test", "other@example.test")))
                .andExpect(status().isBadRequest());
        mvc.perform(post(reviewPath).contentType("application/json").content(review))
                .andExpect(status().isOk()).andExpect(jsonPath("$.verifiedOrder").value(true))
                .andExpect(jsonPath("$.variantInfo").value("M / Arena Mineral"))
                .andExpect(jsonPath("$.status").value("pending")).andExpect(jsonPath("$.email").doesNotExist());

        when(catalog.adminReviews()).thenAnswer(call -> java.util.stream.Stream.of(submitted.get()));
        mvc.perform(put("/api/admin/reviews/" + submitted.get().id() + "/moderate?status=approved")
                        .with(user("operator").roles("ADMIN")).with(csrf()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("approved"));
    }

    @Test
    void changingRatesAndStockKeepsHistoricalCostsAndRejectsStaleStock() throws Exception {
        var item = fixture("ops", "850", 4);
        String productPath = "/api/admin/products/" + item.productId();
        mvc.perform(put(productPath + "/cost").with(user("operator").roles("ADMIN")).with(csrf())
                        .contentType("application/json").content("{\"unitCostMxn\":300}"))
                .andExpect(status().isNoContent());
        var input = checkout("CL", item.line(1));
        var before = orders.createOrder(accepted(input));
        String stockPath = productPath + "/variants/" + item.sku() + "/stock";
        mvc.perform(put(stockPath).with(user("operator").roles("ADMIN")).with(csrf()).contentType("application/json")
                        .content("{\"expected\":3}")).andExpect(status().isBadRequest());
        mvc.perform(put(stockPath).with(user("operator").roles("ADMIN")).with(csrf()).contentType("application/json")
                        .content("{\"expected\":4,\"stock\":6}")).andExpect(status().isConflict());
        mvc.perform(put(stockPath).with(user("operator").roles("ADMIN")).with(csrf()).contentType("application/json")
                        .content("{\"expected\":3,\"stock\":6}")).andExpect(status().isOk())
                .andExpect(jsonPath("$.stock").value(6));
        var rates = """
                {"shippingMxn":222,"indirectTaxPercent":15,"tariffPercent":0,"franchiseUsd":0,
                 "exchangeRate":47,"exchangeRateMargin":0.02,"active":true,"lastVerifiedDate":"2020-01-01"}
                """;
        try {
            mvc.perform(put("/api/admin/countries/CL").with(user("operator").roles("ADMIN")).with(csrf())
                    .contentType("application/json").content(rates.replace("\"2020-01-01\"", "null")))
                    .andExpect(status().isBadRequest());
            mvc.perform(put("/api/admin/countries/CL").with(user("operator").roles("ADMIN")).with(csrf())
                    .contentType("application/json").content(rates)).andExpect(status().isOk());
            assertThat(pricing.quote(pricing.normalize(input), true).shippingMxn()).isEqualByComparingTo("222");
            mvc.perform(post("/api/admin/orders/search").with(user("operator").roles("ADMIN")).with(csrf())
                    .contentType("application/json").content("{\"email\":\"guest@example.test\"}"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$[?(@.orderNumber == '" + before.orderNumber() + "')].exchangeRateUsed", hasItem(45.6)))
                    .andExpect(jsonPath("$[?(@.orderNumber == '" + before.orderNumber() + "')].costs.netMarginMxn", hasItem(498.6)));
        } finally {
            jdbc.update("UPDATE country_rates SET shipping_mxn = 310, last_verified_date = NULL WHERE country_code = 'CL'");
            jdbc.update("UPDATE exchange_rates SET rate = 45.6, margin = 0.035 WHERE currency = 'CLP'");
        }
    }

    @Test
    void outboxRetriesWithTheSameKeyAndTracksDelivery() throws Exception {
        var item = fixture("mail", "850", 1);
        var order = orders.createOrder(accepted(checkout("MX", item.line(1))));
        jdbc.update("UPDATE order_mail_outbox SET next_attempt_at = '2099-01-01' WHERE status = 'PENDING'");
        reservations.confirmVerifiedPayment(payment(order));
        String eventKey = jdbc.queryForObject("""
                SELECT event_key FROM order_mail_outbox WHERE order_id =
                    (SELECT id FROM orders WHERE order_number = ?)
                """, String.class, order.orderNumber());
        var builder = org.springframework.web.client.RestClient.builder().baseUrl("https://mail.example.test")
                .messageConverters(converters -> {
                    converters.clear();
                    converters.add(new org.springframework.http.converter.json.MappingJackson2HttpMessageConverter(mapper));
                });
        var server = org.springframework.test.web.client.MockRestServiceServer.bindTo(builder).build();
        var worker = new OrderMailSender(jdbc, builder.build(), "sender@example.test", "test-key");
        var request = org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo("https://mail.example.test/emails");
        var header = org.springframework.test.web.client.match.MockRestRequestMatchers.header("Idempotency-Key", eventKey);
        var json = org.springframework.http.MediaType.APPLICATION_JSON;
        server.expect(request).andExpect(header).andRespond(
                org.springframework.test.web.client.response.MockRestResponseCreators.withServerError());
        server.expect(request).andExpect(header).andRespond(
                org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess("{\"id\":\"mail-1\"}", json));
        server.expect(org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo("https://mail.example.test/emails/mail-1"))
                .andRespond(org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess("{\"last_event\":\"delivered\"}", json));
        worker.dispatch();
        assertThat(jdbc.queryForMap("SELECT status, attempts, last_error FROM order_mail_outbox WHERE event_key = ?", eventKey))
                .containsEntry("status", "PENDING").containsEntry("attempts", 1).containsEntry("last_error", "HTTP_500");
        jdbc.update("UPDATE order_mail_outbox SET next_attempt_at = '2000-01-01' WHERE event_key = ?", eventKey);
        worker.dispatch();
        assertThat(jdbc.queryForMap("SELECT status, attempts, provider_id FROM order_mail_outbox WHERE event_key = ?", eventKey))
                .containsEntry("status", "ACCEPTED").containsEntry("attempts", 2).containsEntry("provider_id", "mail-1");
        jdbc.update("UPDATE order_mail_outbox SET next_attempt_at = '2000-01-01' WHERE event_key = ?", eventKey);
        worker.dispatch();
        assertThat(jdbc.queryForObject("SELECT status FROM order_mail_outbox WHERE event_key = ?", String.class, eventKey))
                .isEqualTo("DELIVERED");
        server.verify();
    }

    @Test
    void servletSetsHardenedSessionCookie() {
        var response = http.getForEntity("/api/admin/csrf", String.class);
        assertThat(response.getStatusCode().value()).isEqualTo(200);
        assertThat(response.getHeaders().getFirst("Set-Cookie"))
                .contains("JSESSIONID=", "Secure", "HttpOnly", "SameSite=Strict");
    }

    private VariantFixture fixture(String prefix, String price, int stock) throws Exception {
        String id = prefix + "-" + key();
        stubProduct(id, price);
        inventory.ensureSku(new StorefrontDto.Variant(id, id, "M", "Arena Mineral", stock));
        return new VariantFixture(id, id);
    }

    private void stubProduct(String id, String price) throws Exception {
        try (var input = new ClassPathResource("contract/examples.json").getInputStream()) {
            var item = (ObjectNode) mapper.readTree(input).at("/products/0");
            item.put("id", id);
            item.put("priceMxn", new BigDecimal(price));
            when(catalog.product(id)).thenReturn(Optional.of(mapper.treeToValue(item, StorefrontDto.Product.class)));
        }
    }

    private Request checkout(String country, Line... lines) {
        return new Request("Guest@Example.test", "Cliente de prueba",
                new Address(country, "Calle 17", "Centro", "06000"), "paypal", List.of(lines));
    }

    private OrderRequest accepted(Request input) {
        return new OrderRequest(input, key(), pricing.quote(pricing.normalize(input), true).quoteToken());
    }

    private int stock(VariantFixture item) {
        return inventory.bySku(item.sku()).orElseThrow().stock();
    }

    private ReservationService.VerifiedPayment payment(StorefrontDto.Order order) {
        return new ReservationService.VerifiedPayment(order.orderNumber(), "paypal", key(), order.totalMxn(), "MXN");
    }

    private static String key() {
        return UUID.randomUUID().toString();
    }

    private <T> List<T> concurrent(int count, Callable<T> job) throws Exception {
        var ready = new CountDownLatch(count);
        var start = new CountDownLatch(1);
        try (var executor = Executors.newFixedThreadPool(count)) {
            var futures = new ArrayList<java.util.concurrent.Future<T>>();
            for (int i = 0; i < count; i++) {
                futures.add(executor.submit(() -> {
                    ready.countDown();
                    if (!start.await(15, TimeUnit.SECONDS)) throw new IllegalStateException("Prueba de concurrencia vencida.");
                    return job.call();
                }));
            }
            try {
                assertThat(ready.await(15, TimeUnit.SECONDS)).isTrue();
            } finally {
                start.countDown();
            }
            var results = new ArrayList<T>();
            for (var future : futures) results.add(future.get(30, TimeUnit.SECONDS));
            return results;
        }
    }

    private record VariantFixture(String productId, String sku) {
        Line line(int quantity) {
            return new Line(productId, "M", "Arena Mineral", quantity);
        }
    }
}
