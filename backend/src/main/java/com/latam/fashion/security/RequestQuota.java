package com.latam.fashion.security;

import java.time.Duration;
import java.util.HashMap;
import java.util.Map;

public final class RequestQuota {
    private final Map<String, Integer> counts = new HashMap<>();
    private final long window;
    private final int limit;
    private long started = System.nanoTime();
    private int overflow;

    public RequestQuota(Duration window, int limit) {
        this.window = window.toNanos();
        this.limit = limit;
    }

    public synchronized long consume(String key) {
        long now = System.nanoTime();
        if (now - started >= window) {
            counts.clear();
            overflow = 0;
            started = now;
        }
        Integer count = counts.get(key);
        boolean useOverflow = count == null && counts.size() >= 10_000;
        int used = useOverflow ? overflow : counts.getOrDefault(key, 0);
        if (used >= limit) return Duration.ofNanos(window - (now - started) - 1).toSeconds() + 1;
        if (useOverflow) overflow++;
        else counts.put(key, used + 1);
        return 0;
    }
}
