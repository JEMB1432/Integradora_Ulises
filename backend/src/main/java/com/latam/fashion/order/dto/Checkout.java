package com.latam.fashion.order.dto;

import com.latam.fashion.api.StorefrontDto.CartItem;
import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.List;

public final class Checkout {
    private Checkout() {}

    private static final String PLAIN_LINE = "[^<>\\p{Cntrl}]+";
    public record Address(@NotBlank @Size(max = 80) @Pattern(regexp = PLAIN_LINE) String country,
                          @NotBlank @Size(max = 255) @Pattern(regexp = PLAIN_LINE) String street,
                          @NotBlank @Size(max = 120) @Pattern(regexp = PLAIN_LINE) String city,
                          @NotBlank @Size(max = 20) @Pattern(regexp = PLAIN_LINE) String postalCode,
                          @JsonInclude(JsonInclude.Include.NON_NULL)
                          @Size(max = 120) @Pattern(regexp = PLAIN_LINE) String region,
                          @JsonInclude(JsonInclude.Include.NON_NULL)
                          @Pattern(regexp = "\\+?[0-9 ()-]{7,24}") String phone) {
        public Address(String country, String street, String city, String postalCode) {
            this(country, street, city, postalCode, null, null);
        }
    }

    public record Line(@NotBlank @Size(max = 191) String productId, @NotBlank @Size(max = 64) String size,
                       @NotBlank @Size(max = 128) String color, @Min(1) @Max(99) int quantity) {}

    public record Request(@NotBlank @Email @Size(max = 254) String customerEmail,
                          @NotBlank @Size(max = 120) String customerName,
                          @NotNull @Valid Address shippingAddress,
                          @NotBlank @Pattern(regexp = "paypal") String paymentMethod,
                          @NotEmpty @Size(max = 50) List<@NotNull @Valid Line> items) {
        public Request withEmail(String email) {
            return new Request(email, customerName, shippingAddress, paymentMethod, items);
        }
    }

    public record OrderRequest(@NotNull @Valid Request checkout,
                               @NotBlank @Pattern(regexp = "[a-zA-Z0-9_-]{16,100}") String idempotencyKey,
                               @NotBlank @Pattern(regexp = "[a-f0-9]{64}") String quoteToken) {}

    public record Country(String code, String name, String currency, BigDecimal shippingMxn,
                          BigDecimal exchangeRate, BigDecimal exchangeRateMargin, BigDecimal dapRate,
                          String payerRule,
                          @JsonInclude(JsonInclude.Include.NON_NULL) java.time.LocalDate lastVerifiedDate,
                          @JsonInclude(JsonInclude.Include.NON_NULL) String verificationSource,
                          boolean requireRegion, boolean requirePhone) {}

    public record Config(BigDecimal freeShippingThresholdMxn, List<Country> countries, List<String> paymentMethods,
                         @JsonInclude(JsonInclude.Include.NON_NULL) String supportEmail) {}

    public record Quote(String quoteToken, List<CartItem> items, BigDecimal subtotalMxn, BigDecimal shippingMxn,
                        BigDecimal dapEstimatedMxn, BigDecimal totalMxn, String currencyUsed,
                        BigDecimal exchangeRateUsed, BigDecimal exchangeRateMargin, Country country) {}
}
