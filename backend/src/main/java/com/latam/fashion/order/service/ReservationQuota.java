package com.latam.fashion.order.service;

import com.latam.fashion.security.RequestQuota;
import java.time.Duration;
import java.util.HashSet;
import java.util.Set;

final class ReservationQuota {
    private static final Duration WINDOW = Duration.ofMinutes(1);
    private final RequestQuota origins = new RequestQuota(WINDOW, 12);
    private final Set<String> admitted = new HashSet<>();
    private long started = System.nanoTime();

    synchronized long consume(String origin, String key, String fingerprint) {
        long now = System.nanoTime();
        if (now - started >= WINDOW.toNanos()) {
            admitted.clear();
            started = now;
        }
        String request = key + ":" + fingerprint;
        if (admitted.contains(request)) return 0;
        long retry = origins.consume(origin);
        if (retry == 0 && admitted.size() < 20_000) admitted.add(request);
        return retry;
    }
}
