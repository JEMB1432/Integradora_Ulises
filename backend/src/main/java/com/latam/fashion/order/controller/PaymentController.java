package com.latam.fashion.order.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.latam.fashion.api.ApiError;
import com.latam.fashion.order.service.SandboxPayments;
import com.latam.fashion.order.service.SandboxPayments.Access;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/payments")
public class PaymentController {
    private final SandboxPayments payments;

    public PaymentController(SandboxPayments payments) {
        this.payments = payments;
    }

    @PostMapping("/start")
    public ResponseEntity<SandboxPayments.Redirect> start(@Valid @RequestBody Access access) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(payments.start(access));
    }

    @PostMapping("/status")
    public ResponseEntity<SandboxPayments.Status> status(@Valid @RequestBody Access access) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(payments.status(access, false));
    }

    @PostMapping("/return")
    public ResponseEntity<SandboxPayments.Status> returned(@Valid @RequestBody Access access) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(payments.status(access, true));
    }

    @PostMapping("/paypal/webhook")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void paypal(@RequestBody JsonNode event, @RequestHeader HttpHeaders headers) {
        payments.paypalWebhook(event, headers);
    }

    @PostMapping({"/webhook", "/mercadopago/webhook"})
    public ResponseEntity<ApiError> legacyWebhook() {
        return ResponseEntity.status(HttpStatus.GONE)
                .body(new ApiError("WEBHOOK_DISABLED", "El webhook anterior está deshabilitado."));
    }
}
