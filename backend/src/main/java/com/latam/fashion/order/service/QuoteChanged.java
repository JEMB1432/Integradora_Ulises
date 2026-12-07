package com.latam.fashion.order.service;

import com.latam.fashion.order.dto.Checkout.Quote;

public class QuoteChanged extends RuntimeException {
    private final Quote quote;

    public QuoteChanged(Quote quote) {
        this.quote = quote;
    }

    public Quote quote() {
        return quote;
    }
}
