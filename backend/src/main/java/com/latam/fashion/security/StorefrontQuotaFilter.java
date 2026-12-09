package com.latam.fashion.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.latam.fashion.api.ApiError;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Duration;
import java.util.Locale;
import java.util.Map;
import org.springframework.web.filter.OncePerRequestFilter;

final class StorefrontQuotaFilter extends OncePerRequestFilter {
    private static final Duration MINUTE = Duration.ofMinutes(1);
    private static final Duration TEN_MINUTES = Duration.ofMinutes(10);
    private final RequestQuota loginOrigin = new RequestQuota(TEN_MINUTES, 20);
    private final RequestQuota loginAccount = new RequestQuota(TEN_MINUTES, 10);
    private final RequestQuota reviews = new RequestQuota(TEN_MINUTES, 8);
    private final Map<String, RequestQuota> limits = Map.of(
            "/api/checkout/quote", new RequestQuota(MINUTE, 45),
            "/api/orders", new RequestQuota(MINUTE, 100),
            "/api/account/login", new RequestQuota(TEN_MINUTES, 25),
            "/api/account/register", new RequestQuota(TEN_MINUTES, 10),
            "/api/account/verification", new RequestQuota(TEN_MINUTES, 15),
            "/api/payments/start", new RequestQuota(MINUTE, 15),
            "/api/payments/return", new RequestQuota(MINUTE, 30),
            "/api/payments/status", new RequestQuota(MINUTE, 80));
    private final ObjectMapper mapper;

    StorefrontQuotaFilter(ObjectMapper mapper) {
        this.mapper = mapper;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String path = request.getRequestURI().substring(request.getContextPath().length());
        long retry = "POST".equals(request.getMethod()) ? retryAfter(request, path) : 0;
        if (retry == 0) {
            chain.doFilter(request, response);
            return;
        }
        response.setStatus(429);
        response.setHeader("Retry-After", Long.toString(retry));
        response.setHeader("Cache-Control", "no-store");
        response.setContentType("application/json");
        mapper.writeValue(response.getOutputStream(), new ApiError("RATE_LIMITED", "Espera antes de volver a intentar."));
    }

    private long retryAfter(HttpServletRequest request, String path) {
        String address = request.getRemoteAddr();
        if ("/api/admin/login".equals(path)) {
            long originRetry = loginOrigin.consume(address);
            if (originRetry > 0) return originRetry;
            String email = request.getParameter("email");
            return email == null || email.length() > 254 ? 0 : loginAccount.consume(email.strip().toLowerCase(Locale.ROOT));
        }
        if (path.startsWith("/api/catalog/products/") && path.endsWith("/reviews")) return reviews.consume(address);
        RequestQuota budget = limits.get(path);
        return budget == null ? 0 : budget.consume(address);
    }
}
