package com.latam.fashion.admin.controller;

import com.latam.fashion.order.service.PaymentIncidents;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.security.Principal;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/payment-incidents")
public class AdminPaymentController {
    private final PaymentIncidents incidents;

    public AdminPaymentController(PaymentIncidents incidents) {
        this.incidents = incidents;
    }

    @GetMapping
    List<PaymentIncidents.Incident> list(@RequestParam(defaultValue = "0") @Min(0) @Max(10000) int page) {
        return incidents.list(page);
    }

    @PutMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void update(@Valid @RequestBody PaymentIncidents.Change change, Principal actor) {
        incidents.update(change, actor.getName());
    }
}
