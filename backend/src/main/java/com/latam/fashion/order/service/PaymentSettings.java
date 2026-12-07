package com.latam.fashion.order.service;

import org.springframework.boot.context.properties.ConfigurationProperties;
import java.net.URI;
import java.util.ArrayList;
import java.util.List;

@ConfigurationProperties("quickui.payments")
public record PaymentSettings(String publicOrigin, String mercadoPagoToken, String mercadoPagoCollectorId,
                              String mercadoPagoWebhookSecret, String paypalClientId, String paypalSecret,
                              String paypalMerchantId, String paypalWebhookId,
                              boolean mercadoPagoEnabled, boolean paypalEnabled) {
    public PaymentSettings {
        if (mercadoPagoEnabled) validate("Mercado Pago", publicOrigin, mercadoPagoToken,
                mercadoPagoCollectorId, mercadoPagoWebhookSecret);
        if (paypalEnabled) validate("PayPal", publicOrigin, paypalClientId, paypalSecret, paypalMerchantId, paypalWebhookId);
    }

    public List<String> availableMethods() {
        var available = new ArrayList<String>();
        if (mercadoPagoEnabled) available.add("mercadopago");
        if (paypalEnabled) available.add("paypal");
        return List.copyOf(available);
    }

    private static void validate(String provider, String origin, String... values) {
        try {
            require(values);
            httpsOrigin(origin);
        } catch (PaymentFailure ex) {
            throw new IllegalArgumentException("Completa la configuración de " + provider + " y el origen HTTPS.");
        }
    }

    String publicUrl(String path) {
        return httpsOrigin(publicOrigin).resolve(path).toString();
    }

    private static URI httpsOrigin(String publicOrigin) {
        require(publicOrigin);
        URI origin;
        try {
            origin = URI.create(publicOrigin);
        } catch (IllegalArgumentException ex) {
            throw PaymentFailure.unavailable();
        }
        if (!"https".equals(origin.getScheme()) || origin.getHost() == null || origin.getUserInfo() != null
                || origin.getQuery() != null || origin.getFragment() != null
                || !origin.getPath().matches("/?")) throw PaymentFailure.unavailable();
        return origin;
    }

    static void require(String... values) {
        for (String value : values) {
            if (value == null || value.isBlank()) throw PaymentFailure.unavailable();
        }
    }
}
