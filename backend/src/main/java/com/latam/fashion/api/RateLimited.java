package com.latam.fashion.api;

public final class RateLimited extends RuntimeException {
    private final long retryAfter;

    public RateLimited(long retryAfter) {
        this.retryAfter = retryAfter;
    }

    public long retryAfter() {
        return retryAfter;
    }
}
