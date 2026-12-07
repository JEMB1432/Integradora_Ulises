package com.latam.fashion.order.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.latam.fashion.api.StorefrontDto.Address;
import com.latam.fashion.api.StorefrontDto.TimelineEvent;
import com.latam.fashion.order.service.OrderCosts.Breakdown;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public final class OrderViews {
    private OrderViews() {}

    public record Lookup(@NotBlank @Email @Size(max = 254) String email,
                         @NotBlank @Size(max = 255) String orderNumber) {
        public Lookup {
            if (email != null) email = email.strip();
        }
    }
    public record CustomerSearch(@NotBlank @Email @Size(max = 254) String email) {
        public CustomerSearch {
            if (email != null) email = email.strip();
        }
    }
    public record StatusUpdate(@NotBlank @Size(max = 24) String status,
                               @Size(max = 120) String courier, @Size(max = 191) String trackingNumber) {}
    public record ReturnUpdate(@NotBlank @Size(max = 1000) String notes) {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Tracking(String orderNumber, String status, String courier, String trackingNumber,
                           Instant reservationExpiresAt, String cancellationReason, List<TimelineEvent> timeline) {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record AdminOrder(String orderNumber, Instant createdAt, String status, String customerEmail,
                             String customerName, Address shippingAddress, String destinationCountry,
                             BigDecimal totalMxn, BigDecimal shippingMxn, String paymentMethod,
                             String courier, String trackingNumber, boolean paymentVerified,
                             List<String> allowedStatuses, String currencyUsed, BigDecimal exchangeRateUsed,
                             BigDecimal exchangeRateMargin, Breakdown costs, String returnNotes) {}
}
