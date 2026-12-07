package com.latam.fashion.order.service;

import java.time.Duration;
import com.latam.fashion.security.RequestQuota;
import org.springframework.stereotype.Component;

@Component
public class LookupLimiter {
    private final RequestQuota clients = new RequestQuota(Duration.ofMinutes(10), 10);
    private final RequestQuota orders = new RequestQuota(Duration.ofMinutes(10), 30);

    public long retryAfter(String address, String orderNumber) {
        long retry = clients.consume(address);
        return retry > 0 ? retry : orders.consume(orderNumber);
    }
}
