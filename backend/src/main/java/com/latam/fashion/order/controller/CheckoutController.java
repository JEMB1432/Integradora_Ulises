package com.latam.fashion.order.controller;

import com.latam.fashion.order.dto.Checkout.*;
import com.latam.fashion.order.service.CheckoutPricing;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
public class CheckoutController {
    private final CheckoutPricing pricing;

    public CheckoutController(CheckoutPricing pricing) {
        this.pricing = pricing;
    }

    @GetMapping("/api/config/checkout")
    public Config config() {
        return pricing.config();
    }

    @PostMapping("/api/checkout/quote")
    public ResponseEntity<Quote> quote(@Valid @RequestBody Request request) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(pricing.quote(pricing.normalize(request), true));
    }
}
