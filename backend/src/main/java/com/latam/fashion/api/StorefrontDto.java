package com.latam.fashion.api;

import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;

public final class StorefrontDto {
    private StorefrontDto() {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Product(@NotBlank @jakarta.validation.constraints.Size(max = 191) String id, @NotBlank String name,
                          @NotBlank String slug, @Pattern(regexp = "[a-z0-9]+(?:-[a-z0-9]+)*") @NotNull String category,
                          @NotBlank String categoryLabel,
                          @NotBlank String brandLine, @NotNull String collection, String badge, String badgeType,
                          @NotNull @PositiveOrZero BigDecimal priceMxn, @NotNull String description,
                          @NotNull String composition,
                          @NotNull List<String> details, @NotNull List<String> careInstructions,
                          @NotEmpty List<@NotBlank String> images,
                          @NotEmpty List<@NotNull @Valid Color> colors,
                          @NotEmpty List<@NotNull @Valid Size> sizes, @NotNull List<Measurement> measurements,
                          BigDecimal rating, int reviewCount, Boolean featuredInHome,
                          Boolean featuredInCatalog, boolean active, Map<String, Object> attributes) {
        public Product withAvailability(List<Color> colors, List<Size> sizes) {
            return new Product(id, name, slug, category, categoryLabel, brandLine, collection, badge, badgeType,
                    priceMxn, description, composition, details, careInstructions, images, colors, sizes,
                    measurements, rating, reviewCount, featuredInHome, featuredInCatalog, active, attributes);
        }
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Color(@NotBlank @jakarta.validation.constraints.Size(max = 128) String name, @NotBlank String hex,
                        String accentHex, boolean available) {}
    public record Size(@NotBlank @jakarta.validation.constraints.Size(max = 64) String size, String label, int stock) {}
    public record Measurement(String size, String chest, String length, String sleeve) {}
    public record Variant(String sku, String productId, String size, String color, int stock) {}
    public record Review(String id, String productId, String author, boolean verifiedOrder, int rating,
                         String date, String text, String variantInfo, String status) {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Order(String orderNumber, String idempotencyKey, Instant createdAt,
                        String customerEmail, String customerName, Address shippingAddress,
                        List<CartItem> items, BigDecimal subtotalMxn, BigDecimal shippingMxn,
                        BigDecimal dapEstimatedMxn, BigDecimal totalMxn, String currencyUsed,
                        BigDecimal exchangeRateUsed, String status, String paymentMethod, String paymentId,
                        String courier, String trackingNumber, List<TimelineEvent> timeline,
                        String returnNotes, String cancellationReason, Instant reservationExpiresAt,
                        BigDecimal exchangeRateMargin) {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Address(String country, String street, String city, String postalCode, String region, String phone) {
        public Address(String country, String street, String city, String postalCode) {
            this(country, street, city, postalCode, null, null);
        }
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record CartItem(String id, String productId, String productName, BigDecimal priceMxn, int quantity,
                           String size, String color, String image, String collection, String composition,
                           int maxStock) {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record TimelineEvent(String status, Instant timestamp, String location, String note) {}
}
