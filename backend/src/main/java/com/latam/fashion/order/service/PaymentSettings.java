package com.latam.fashion.order.service;

import org.springframework.boot.context.properties.ConfigurationProperties;
import java.net.URI;
import java.util.List;

@ConfigurationProperties("quickui.payments")
public record PaymentSettings(String publicOrigin, String paypalClientId, String paypalSecret,
                              String paypalMerchantId, String paypalWebhookId, boolean paypalEnabled) {
    public PaymentSettings {
        if (paypalEnabled) validate(publicOrigin, paypalClientId, paypalSecret, paypalMerchantId, paypalWebhookId);
    }

    public List<String> availableMethods() {
        return paypalEnabled ? List.of("paypal") : List.of();
    }

    private static void validate(String origin, String... values) {
        try {
            require(values);
            httpsOrigin(origin);
        } catch (PaymentFailure ex) {
            throw new IllegalArgumentException("Completa la configuración de PayPal y el origen HTTPS.");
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
