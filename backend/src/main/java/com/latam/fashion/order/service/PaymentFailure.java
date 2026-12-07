package com.latam.fashion.order.service;

import org.springframework.http.HttpStatus;

public class PaymentFailure extends RuntimeException {
    private final HttpStatus status;
    private final String code;

    PaymentFailure(HttpStatus status, String code, String message) {
        super(message);
        this.status = status;
        this.code = code;
    }

    public HttpStatus status() { return status; }
    public String code() { return code; }

    static PaymentFailure unavailable() {
        return new PaymentFailure(HttpStatus.SERVICE_UNAVAILABLE, "PAYMENT_UNAVAILABLE",
                "El entorno de pruebas de esta pasarela aún no está configurado.");
    }

    static PaymentFailure upstream() {
        return new PaymentFailure(HttpStatus.BAD_GATEWAY, "PAYMENT_GATEWAY_ERROR",
                "No pudimos consultar la pasarela. Intenta de nuevo.");
    }

    static PaymentFailure mismatch() {
        return new PaymentFailure(HttpStatus.UNPROCESSABLE_ENTITY, "PAYMENT_MISMATCH",
                "La referencia o los datos del pago no coinciden con el pedido.");
    }

    static PaymentFailure signature() {
        return new PaymentFailure(HttpStatus.UNAUTHORIZED, "INVALID_WEBHOOK_SIGNATURE",
                "No se pudo autenticar la notificación.");
    }
}
