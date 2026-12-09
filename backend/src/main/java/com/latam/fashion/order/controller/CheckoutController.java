package com.latam.fashion.order.controller;

import com.latam.fashion.order.dto.Checkout.*;
import com.latam.fashion.buyer.BuyerAccounts;
import jakarta.servlet.http.HttpServletRequest;
import com.latam.fashion.order.service.CheckoutPricing;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
public class CheckoutController {
    private final CheckoutPricing pricing;
    private final BuyerAccounts accounts;

    public CheckoutController(CheckoutPricing pricing, BuyerAccounts accounts) {
        this.pricing = pricing;
        this.accounts = accounts;
    }

    @GetMapping("/api/config/checkout")
    public Config config() {
        return pricing.config();
    }

    @PostMapping("/api/checkout/quote")
    public ResponseEntity<Quote> quote(@Valid @RequestBody Request request, HttpServletRequest http) {
        var buyer = accounts.current(http);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(pricing.quote(pricing.normalize(request.withEmail(buyer.email())), true));
    }
}
