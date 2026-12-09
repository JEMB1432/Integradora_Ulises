package com.latam.fashion.order.controller;

import com.latam.fashion.order.dto.Checkout.OrderRequest;
import com.latam.fashion.api.StorefrontDto;
import com.latam.fashion.api.ApiError;
import com.latam.fashion.buyer.BuyerAccounts;
import com.latam.fashion.order.dto.OrderViews.Lookup;
import com.latam.fashion.order.service.LookupLimiter;
import com.latam.fashion.order.service.OrderService;
import com.latam.fashion.order.service.OrderTracking;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Locale;

@RestController
@RequestMapping("/api/orders")
public class OrderController {

    private final OrderService orderService;
    private final OrderTracking tracking;
    private final LookupLimiter limiter;
    private final BuyerAccounts accounts;

    public OrderController(OrderService orderService, OrderTracking tracking, LookupLimiter limiter, BuyerAccounts accounts) {
        this.orderService = orderService;
        this.tracking = tracking;
        this.limiter = limiter;
        this.accounts = accounts;
    }

    @PostMapping
    public ResponseEntity<StorefrontDto.Order> createOrder(@Valid @RequestBody OrderRequest request, HttpServletRequest http) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(orderService.createOrder(request, http.getRemoteAddr(), accounts.current(http)));
    }

    @PostMapping("/lookup")
    public ResponseEntity<?> lookup(@Valid @RequestBody Lookup input, HttpServletRequest request) {
        String number = input.orderNumber().strip().toUpperCase(Locale.ROOT);
        long retryAfter = limiter.retryAfter(request.getRemoteAddr(), number);
        if (retryAfter > 0) {
            return ResponseEntity.status(429).cacheControl(CacheControl.noStore())
                    .header(HttpHeaders.RETRY_AFTER, Long.toString(retryAfter))
                    .body(new ApiError("LOOKUP_LIMIT", "Demasiados intentos. Intenta más tarde."));
        }
        return tracking.lookup(number, input.email()).<ResponseEntity<?>>map(result ->
                        ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(result))
                .orElseGet(() -> ResponseEntity.status(404).cacheControl(CacheControl.noStore())
                        .body(new ApiError("ORDER_NOT_FOUND", "No encontramos un pedido con esos datos.")));
    }
}
