package com.latam.fashion.order.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.latam.fashion.order.model.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;

import static com.latam.fashion.order.service.GatewayHttp.*;

@Component
class MercadoPagoSandbox {
    private final RestClient client;
    private final PaymentSettings settings;

    MercadoPagoSandbox(RestClient.Builder builder, PaymentSettings settings) {
        this.client = client(builder, "https://api.mercadopago.com").build();
        this.settings = settings;
    }

    Checkout start(Order order, String returnToken) {
        PaymentSettings.require(settings.mercadoPagoCollectorId(), settings.mercadoPagoWebhookSecret());
        String returned = settings.publicUrl("/?payment=returned&resume=" + returnToken);
        var preference = Map.of(
                "external_reference", order.getOrderNumber(),
                "items", List.of(Map.of("title", "Pedido Aura", "quantity", 1,
                        "currency_id", "MXN", "unit_price", order.getTotalAmount())),
                "back_urls", Map.of("success", returned, "pending", returned,
                        "failure", settings.publicUrl("/?payment=interrupted&resume=" + returnToken)),
                "auto_return", "approved",
                "notification_url", settings.publicUrl("/api/payments/mercadopago/webhook?source_news=webhooks"),
                "expires", true,
                "expiration_date_from", order.getCreatedAt().atOffset(ZoneOffset.UTC).toString(),
                "expiration_date_to", order.getReservationExpiresAt().atOffset(ZoneOffset.UTC).toString());
        var result = json(() -> client.post().uri("/checkout/preferences").headers(h -> h.setBearerAuth(token()))
                .body(preference).retrieve().body(JsonNode.class));
        if (!settings.mercadoPagoCollectorId().equals(result.path("collector_id").asText())) {
            throw PaymentFailure.mismatch();
        }
        return new Checkout(id(result.path("id").asText()),
                approvalUrl(result.path("sandbox_init_point").asText(), "sandbox.mercadopago.com.mx"));
    }

    Attempt payment(String paymentId) {
        if (!paymentId.matches("[0-9]{1,30}")) throw PaymentFailure.mismatch();
        PaymentSettings.require(settings.mercadoPagoCollectorId());
        var result = json(() -> client.get().uri("/v1/payments/{id}", paymentId)
                .headers(h -> h.setBearerAuth(token())).retrieve().body(JsonNode.class));
        if (!paymentId.equals(result.path("id").asText())
                || !settings.mercadoPagoCollectorId().equals(result.path("collector_id").asText())
                || !result.path("live_mode").isBoolean() || result.path("live_mode").asBoolean()) {
            throw PaymentFailure.mismatch();
        }
        String status = switch (result.path("status").asText()) {
            case "approved" -> result.path("transaction_amount_refunded").decimalValue().signum() > 0
                    || "partially_refunded".equals(result.path("status_detail").asText()) ? "PARTIALLY_REVERSED" : "APPROVED";
            case "rejected" -> "REJECTED";
            case "cancelled" -> "CANCELLED";
            case "refunded", "charged_back" -> "REVERSED";
            default -> "PENDING";
        };
        return new Attempt(paymentId, result.path("external_reference").asText(),
                amount(result.path("transaction_amount")), result.path("currency_id").asText(), status);
    }

    void verify(String signature, String requestId, String paymentId) {
        PaymentSettings.require(settings.mercadoPagoWebhookSecret());
        if (signature == null || !paymentId.matches("[0-9]{1,30}")
                || requestId == null || !requestId.matches("[A-Za-z0-9_-]{1,191}")) throw PaymentFailure.signature();
        String timestamp = signaturePart(signature, "ts");
        String digest = signaturePart(signature, "v1");
        if (!timestamp.matches("[0-9]{1,16}") || !digest.matches("[0-9a-fA-F]{64}")) throw PaymentFailure.signature();
        String manifest = "id:" + paymentId + ";request-id:" + requestId + ";ts:" + timestamp + ";";
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(settings.mercadoPagoWebhookSecret().getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            if (!MessageDigest.isEqual(mac.doFinal(manifest.getBytes(StandardCharsets.UTF_8)),
                    HexFormat.of().parseHex(digest))) throw PaymentFailure.signature();
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("HmacSHA256 no está disponible.", ex);
        }
    }

    private String signaturePart(String signature, String field) {
        var matches = Arrays.stream(signature.split(",")).map(String::strip)
                .filter(part -> part.startsWith(field + "=")).toList();
        return matches.size() == 1 ? matches.getFirst().substring(field.length() + 1) : "";
    }

    private String token() {
        String token = settings.mercadoPagoToken();
        PaymentSettings.require(token);
        return token;
    }
}
