package com.latam.fashion.order.service;

import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.math.BigDecimal;
import java.net.URI;
import java.time.Duration;
import java.util.function.Supplier;

final class GatewayHttp {
    private GatewayHttp() {}

    static RestClient.Builder client(RestClient.Builder builder, String baseUrl) {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(4));
        factory.setReadTimeout(Duration.ofSeconds(8));
        return builder.clone().baseUrl(baseUrl).requestFactory(factory);
    }

    static JsonNode json(Supplier<JsonNode> call) {
        try {
            JsonNode result = call.get();
            if (result == null || !result.isObject()) throw PaymentFailure.upstream();
            return result;
        } catch (RestClientException ex) {
            throw PaymentFailure.upstream();
        }
    }

    static String id(String value) {
        if (value == null || !value.matches("[A-Za-z0-9_-]{1,191}")) throw PaymentFailure.mismatch();
        return value;
    }

    static BigDecimal amount(JsonNode value) {
        try {
            return new BigDecimal(value.asText());
        } catch (NumberFormatException ex) {
            throw PaymentFailure.mismatch();
        }
    }

    static String approvalUrl(String url, String host) {
        try {
            URI uri = URI.create(url);
            if ("https".equals(uri.getScheme()) && host.equalsIgnoreCase(uri.getHost())
                    && uri.getUserInfo() == null && (uri.getPort() == -1 || uri.getPort() == 443)) return url;
        } catch (IllegalArgumentException ignored) {
            throw PaymentFailure.upstream();
        }
        throw PaymentFailure.upstream();
    }

    record Checkout(String id, String approvalUrl) {}
    record Attempt(String id, String reference, BigDecimal amount, String currency, String status) {}
}
