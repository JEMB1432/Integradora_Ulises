package com.latam.fashion.api;

import com.latam.fashion.order.dto.Checkout.Quote;
import com.latam.fashion.order.service.QuoteChanged;
import com.latam.fashion.order.service.PaymentFailure;
import org.springframework.http.*;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashMap;

@RestControllerAdvice
public class ApiExceptionHandler extends ResponseEntityExceptionHandler {
    @ExceptionHandler(org.springframework.dao.DataIntegrityViolationException.class)
    ResponseEntity<ApiError> persistenceConflict() {
        org.slf4j.LoggerFactory.getLogger(ApiExceptionHandler.class).warn("operational_alert type=storage_constraint");
        return ResponseEntity.status(HttpStatus.CONFLICT).cacheControl(CacheControl.noStore())
                .body(new ApiError("STORAGE_CONFLICT", "La operación no pudo guardarse. Intenta de nuevo."));
    }

    @ExceptionHandler(RateLimited.class)
    ResponseEntity<ApiError> rateLimited(RateLimited ex) {
        return ResponseEntity.status(429).header(HttpHeaders.RETRY_AFTER, Long.toString(ex.retryAfter()))
                .cacheControl(CacheControl.noStore()).body(new ApiError("RATE_LIMITED", "Espera antes de volver a intentar."));
    }

    @ExceptionHandler(PaymentFailure.class)
    ResponseEntity<ApiError> paymentFailure(PaymentFailure ex) {
        return ResponseEntity.status(ex.status()).cacheControl(CacheControl.noStore())
                .body(new ApiError(ex.code(), ex.getMessage()));
    }

    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(
            MethodArgumentNotValidException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        var fields = new LinkedHashMap<String, String>();
        ex.getBindingResult().getFieldErrors().forEach(error ->
                fields.putIfAbsent(error.getField(), error.getDefaultMessage()));
        return new ResponseEntity<>(new ApiError("INVALID_INPUT", "Revisa los campos indicados.", fields),
                headers, status);
    }

    @Override
    protected ResponseEntity<Object> handleExceptionInternal(
            Exception ex, Object body, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        ApiError error = switch (status.value()) {
            case 400 -> new ApiError("INVALID_INPUT", "La solicitud contiene datos inválidos.");
            case 401 -> new ApiError("AUTHENTICATION_REQUIRED", ex instanceof ResponseStatusException missing
                    && missing.getReason() != null ? missing.getReason() : "Se requiere iniciar sesión.");
            case 404 -> new ApiError("NOT_FOUND", "No se encontró el recurso.");
            case 409 -> new ApiError("CATALOG_CONFLICT", ex instanceof ResponseStatusException conflict
                    && conflict.getReason() != null ? conflict.getReason() : "La solicitud entra en conflicto con los datos actuales.");
            case 503 -> new ApiError("SERVICE_UNAVAILABLE", ex instanceof ResponseStatusException unavailable
                    && unavailable.getReason() != null ? unavailable.getReason() : "El servicio no está disponible.");
            default -> new ApiError("REQUEST_FAILED", "No se pudo procesar la solicitud.");
        };
        return super.handleExceptionInternal(ex, error, headers, status, request);
    }

    @ExceptionHandler(OrderConflict.Failure.class)
    ResponseEntity<ApiError> orderConflict(OrderConflict.Failure ex) {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(ex.error());
    }

    @ExceptionHandler(QuoteChanged.class)
    ResponseEntity<QuoteConflict> quoteChanged(QuoteChanged ex) {
        return ResponseEntity.status(HttpStatus.CONFLICT).cacheControl(CacheControl.noStore())
                .body(new QuoteConflict("QUOTE_CHANGED", "La cotización cambió. Revisa los importes antes de reservar.",
                        java.util.Map.of(), ex.quote()));
    }

    public record QuoteConflict(String code, String message, java.util.Map<String, String> fields, Quote quote) {}

    @ExceptionHandler(InvalidFieldException.class)
    ResponseEntity<ApiError> invalidField(InvalidFieldException ex) {
        return ResponseEntity.badRequest().body(new ApiError("INVALID_INPUT", "Revisa los campos indicados.",
                java.util.Map.of(ex.field(), ex.getMessage())));
    }
}
