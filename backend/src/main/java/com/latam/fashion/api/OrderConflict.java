package com.latam.fashion.api;

public enum OrderConflict {
    STOCK_CONFLICT("No hay existencias suficientes para la variante solicitada."),
    IDEMPOTENCY_CONFLICT("La clave de idempotencia ya corresponde a otra solicitud."),
    ORDER_STATUS_CONFLICT("El pedido no admite esa transición de estado.");

    private final String message;

    OrderConflict(String message) {
        this.message = message;
    }

    public Failure failure() {
        return new Failure(new ApiError(name(), message));
    }

    public static final class Failure extends RuntimeException {
        private final ApiError error;

        private Failure(ApiError error) {
            super(error.message());
            this.error = error;
        }

        public ApiError error() {
            return error;
        }
    }
}
