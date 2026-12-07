package com.latam.fashion.order.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.latam.fashion.order.model.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.util.List;
import java.util.Map;

import static com.latam.fashion.order.service.GatewayHttp.*;

@Component
class PayPalSandbox {
    private final RestClient client;
    private final PaymentSettings settings;
    private final ObjectMapper mapper;

    PayPalSandbox(RestClient.Builder builder, PaymentSettings settings, ObjectMapper mapper) {
        this.client = client(builder, "https://api-m.sandbox.paypal.com").build();
        this.settings = settings;
        this.mapper = mapper;
    }

    Checkout start(Order order, String returnToken) {
        PaymentSettings.require(settings.paypalMerchantId(), settings.paypalWebhookId());
        var unit = Map.of("reference_id", order.getOrderNumber(), "custom_id", order.getOrderNumber(),
                "payee", Map.of("merchant_id", settings.paypalMerchantId()),
                "amount", Map.of("currency_code", "MXN", "value", order.getTotalAmount().toPlainString()));
        var context = Map.of("return_url", settings.publicUrl("/?payment=returned&resume=" + returnToken),
                "cancel_url", settings.publicUrl("/?payment=interrupted&resume=" + returnToken),
                "user_action", "PAY_NOW", "shipping_preference", "NO_SHIPPING");
        String access = token();
        var result = json(() -> client.post().uri("/v2/checkout/orders")
                .headers(h -> h.setBearerAuth(access)).header("PayPal-Request-Id", requestId("order", order))
                .body(Map.of("intent", "CAPTURE", "purchase_units", List.of(unit),
                        "payment_source", Map.of("paypal", Map.of("experience_context", context))))
                .retrieve().body(JsonNode.class));
        for (var link : result.path("links")) {
            if (List.of("approve", "payer-action").contains(link.path("rel").asText())) {
                return new Checkout(id(result.path("id").asText()),
                        approvalUrl(link.path("href").asText(), "www.sandbox.paypal.com"));
            }
        }
        throw PaymentFailure.upstream();
    }

    JsonNode orderDetails(String providerId) {
        String access = token();
        return json(() -> client.get().uri("/v2/checkout/orders/{id}", id(providerId))
                .headers(h -> h.setBearerAuth(access)).retrieve().body(JsonNode.class));
    }

    JsonNode captureDetails(String captureId) {
        String access = token();
        return json(() -> client.get().uri("/v2/payments/captures/{id}", id(captureId))
                .headers(h -> h.setBearerAuth(access)).retrieve().body(JsonNode.class));
    }

    JsonNode capture(String providerId, Order order) {
        String access = token();
        return json(() -> {
            try {
                return client.post().uri("/v2/checkout/orders/{id}/capture", id(providerId))
                        .headers(h -> h.setBearerAuth(access)).header("PayPal-Request-Id", requestId("pay", order))
                        .header("Prefer", "return=representation").contentType(MediaType.APPLICATION_JSON)
                        .body(Map.of()).retrieve().body(JsonNode.class);
            } catch (RestClientResponseException ex) {
                if (ex.getStatusCode().value() == 422) {
                    try {
                        for (var detail : mapper.readTree(ex.getResponseBodyAsString()).path("details")) {
                            if (List.of("INSTRUMENT_DECLINED", "PAYER_CANNOT_PAY", "TRANSACTION_REFUSED")
                                    .contains(detail.path("issue").asText())) {
                                throw new PaymentFailure(HttpStatus.UNPROCESSABLE_ENTITY, "PAYMENT_DECLINED",
                                        "PayPal rechazó el pago. Puedes volver a la pasarela para intentarlo de nuevo.");
                            }
                        }
                    } catch (com.fasterxml.jackson.core.JsonProcessingException malformed) {
                        throw PaymentFailure.upstream();
                    }
                }
                throw ex;
            }
        });
    }

    JsonNode verifyOrder(JsonNode result, Order order, String providerId) {
        PaymentSettings.require(settings.paypalMerchantId());
        var units = result.path("purchase_units");
        if (!providerId.equals(result.path("id").asText()) || !units.isArray() || units.size() != 1) {
            throw PaymentFailure.mismatch();
        }
        var unit = units.get(0);
        if (!order.getOrderNumber().equals(unit.path("reference_id").asText())
                || !order.getOrderNumber().equals(unit.path("custom_id").asText())
                || !settings.paypalMerchantId().equals(unit.path("payee").path("merchant_id").asText())
                || !"MXN".equals(unit.path("amount").path("currency_code").asText())
                || order.getTotalAmount().compareTo(amount(unit.path("amount").path("value"))) != 0) {
            throw PaymentFailure.mismatch();
        }
        return unit;
    }

    Attempt attempt(JsonNode capture, Order order) {
        String status = switch (capture.path("status").asText()) {
            case "COMPLETED" -> "APPROVED";
            case "DECLINED", "DENIED", "FAILED" -> "REJECTED";
            case "REFUNDED", "REVERSED" -> "REVERSED";
            case "PARTIALLY_REFUNDED" -> "PARTIALLY_REVERSED";
            default -> "PENDING";
        };
        var amount = capture.path("amount");
        return new Attempt(id(capture.path("id").asText()), order.getOrderNumber(),
                amount(amount.path("value")), amount.path("currency_code").asText(), status);
    }

    void verifyWebhook(JsonNode event, HttpHeaders headers) {
        PaymentSettings.require(settings.paypalWebhookId());
        var body = new java.util.LinkedHashMap<String, Object>();
        for (String field : List.of("auth_algo", "cert_url", "transmission_id", "transmission_sig", "transmission_time")) {
            String value = headers.getFirst("paypal-" + field.replace('_', '-'));
            if (value == null || value.isBlank()) throw PaymentFailure.signature();
            body.put(field, value);
        }
        body.put("webhook_id", settings.paypalWebhookId());
        body.put("webhook_event", event);
        String access = token();
        var result = json(() -> client.post().uri("/v1/notifications/verify-webhook-signature")
                .headers(h -> h.setBearerAuth(access)).body(body).retrieve().body(JsonNode.class));
        if (!"SUCCESS".equals(result.path("verification_status").asText())) throw PaymentFailure.signature();
    }

    private String token() {
        PaymentSettings.require(settings.paypalClientId(), settings.paypalSecret());
        var result = json(() -> client.post().uri("/v1/oauth2/token")
                .headers(h -> h.setBasicAuth(settings.paypalClientId(), settings.paypalSecret()))
                .contentType(MediaType.APPLICATION_FORM_URLENCODED).body("grant_type=client_credentials")
                .retrieve().body(JsonNode.class));
        String token = result.path("access_token").asText();
        if (token.isBlank()) throw PaymentFailure.upstream();
        return token;
    }

    private String requestId(String action, Order order) {
        String number = order.getOrderNumber();
        return action + "-" + number.substring(number.lastIndexOf('-') + 1);
    }
}
