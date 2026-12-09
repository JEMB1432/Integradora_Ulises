package com.latam.fashion.order.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.latam.fashion.api.InvalidFieldException;
import com.latam.fashion.api.OrderConflict;
import com.latam.fashion.api.StorefrontDto.CartItem;
import com.latam.fashion.catalog.DynamoCatalog;
import com.latam.fashion.catalog.Inventory;
import com.latam.fashion.order.dto.Checkout.*;
import com.latam.fashion.order.model.CountryRate;
import com.latam.fashion.order.model.ExchangeRate;
import com.latam.fashion.order.repository.CountryRateRepository;
import com.latam.fashion.order.repository.ExchangeRateRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

@Service
public class CheckoutPricing {
    @org.springframework.beans.factory.annotation.Value("${quickui.checkout.allow-demo-rates:false}")
    private boolean allowDemoRates;
    @org.springframework.beans.factory.annotation.Value("${QUICKUI_SUPPORT_EMAIL:}")
    private String supportEmail;
    private static final BigDecimal FREE_SHIPPING = new BigDecimal("1000.00");
    private static final Set<String> CURRENCIES = Set.of("MXN", "COP", "CLP", "PEN", "ARS");
    private static final Comparator<Selection> SELECTION_ORDER = Comparator.comparing(Selection::productId)
            .thenComparing(Selection::size).thenComparing(Selection::color);

    private final CountryRateRepository countries;
    private final ExchangeRateRepository rates;
    private final DynamoCatalog catalog;
    private final Inventory inventory;
    private final ObjectMapper mapper;
    private final PaymentSettings paymentSettings;

    public CheckoutPricing(CountryRateRepository countries, ExchangeRateRepository rates,
                           DynamoCatalog catalog, Inventory inventory, ObjectMapper mapper, PaymentSettings paymentSettings) {
        this.countries = countries;
        this.rates = rates;
        this.catalog = catalog;
        this.inventory = inventory;
        this.mapper = mapper;
        this.paymentSettings = paymentSettings;
    }

    @org.springframework.transaction.annotation.Transactional(readOnly = true)
    public Config config() {
        var exchangeRates = rates.findAll().stream().collect(Collectors.toMap(ExchangeRate::getCurrency, rate -> rate));
        var available = countries.findAll().stream().filter(this::operational)
                .filter(country -> CURRENCIES.contains(country.getCurrency()))
                .map(country -> country(country, exchangeRates.get(country.getCurrency())))
                .flatMap(Optional::stream).sorted(Comparator.comparing(Country::code)).toList();
        return new Config(FREE_SHIPPING, available, paymentSettings.availableMethods(),
                supportEmail.matches("[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}") ? supportEmail : null);
    }

    public Request normalize(Request request) {
        Address address = request.shippingAddress();
        String code = switch (address.country().strip().toUpperCase(Locale.ROOT)) {
            case "MÉXICO", "MEXICO", "MXN" -> "MX";
            case "COLOMBIA", "COP" -> "CO";
            case "CHILE", "CLP" -> "CL";
            case "PERÚ", "PERU", "PEN" -> "PE";
            case "ARGENTINA", "ARS" -> "AR";
            default -> address.country().strip().toUpperCase(Locale.ROOT);
        };
        var counts = new TreeMap<Selection, Integer>(SELECTION_ORDER);
        request.items().forEach(line -> counts.merge(
                new Selection(line.productId().strip(), line.size().strip(), line.color().strip()),
                line.quantity(), Integer::sum));
        var items = counts.entrySet().stream().map(entry -> {
            Selection item = entry.getKey();
            if (entry.getValue() > 99) throw new InvalidFieldException("items", "El máximo por variante es 99.");
            return new Line(item.productId(), item.size(), item.color(), entry.getValue());
        }).toList();
        return new Request(request.customerEmail().strip().toLowerCase(Locale.ROOT), request.customerName().strip(),
                new Address(code, address.street().strip(), address.city().strip(), address.postalCode().strip(),
                        optional(address.region()), address.phone() == null ? null : address.phone().replaceAll("[ ()-]", "")),
                request.paymentMethod(), items);
    }

    @org.springframework.transaction.annotation.Transactional(readOnly = true)
    public Quote quote(Request request, boolean requireStock) {
        if (!"paypal".equals(request.paymentMethod())) {
            throw new InvalidFieldException("paymentMethod", "Selecciona PayPal.");
        }
        if (!allowDemoRates && !paymentSettings.paypalEnabled()) {
            throw PaymentFailure.unavailable();
        }
        Country country = activeCountry(request.shippingAddress().country());
        Address address = request.shippingAddress();
        if (!allowDemoRates && country.requireRegion() && address.region() == null) {
            throw new InvalidFieldException("shippingAddress.region", "Indica el estado, la región o la provincia.");
        }
        if (((!allowDemoRates && country.requirePhone()) || address.phone() != null)
                && (address.phone() == null || !address.phone().matches("\\+?[0-9]{7,15}"))) {
            throw new InvalidFieldException("shippingAddress.phone", "Indica un teléfono de entrega válido.");
        }
        var ids = request.items().stream().map(Line::productId).distinct().toList();
        var products = ids.stream().map(id -> catalog.product(id).filter(com.latam.fashion.api.StorefrontDto.Product::active)
                        .orElseThrow(() -> new InvalidFieldException("items", "El carrito contiene un producto no disponible.")))
                .collect(Collectors.toMap(com.latam.fashion.api.StorefrontDto.Product::id, product -> product));
        var variants = inventory.forProducts(ids).stream().collect(Collectors.toMap(
                variant -> new Selection(variant.productId(), variant.size(), variant.color()), variant -> variant));

        var items = request.items().stream().map(line -> {
            var product = products.get(line.productId());
            var variant = variants.get(new Selection(line.productId(), line.size(), line.color()));
            if (variant == null || product.sizes().stream().noneMatch(size -> size.size().equals(line.size()))
                    || product.colors().stream().noneMatch(color -> color.name().equals(line.color()))) {
                throw new InvalidFieldException("items", "El carrito contiene una variante no disponible.");
            }
            if (requireStock && variant.stock() < line.quantity()) throw OrderConflict.STOCK_CONFLICT.failure();
            return new CartItem(variant.sku(), product.id(), product.name(), money(product.priceMxn()),
                    line.quantity(), variant.size(), variant.color(), product.images().getFirst(),
                    product.collection(), product.composition(), variant.stock());
        }).sorted(Comparator.comparing(CartItem::id)).toList();
        var subtotal = items.stream().map(item -> item.priceMxn().multiply(BigDecimal.valueOf(item.quantity())))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        var shipping = subtotal.compareTo(FREE_SHIPPING) >= 0 ? money(BigDecimal.ZERO) : country.shippingMxn();
        var dap = subtotal.multiply(country.dapRate()).setScale(0, RoundingMode.HALF_UP);
        var prices = items.stream().map(item -> new Price(item.id(), item.priceMxn(), item.quantity())).toList();
        String token = fingerprint(new AcceptedPrice(request, prices, country, shipping, dap));
        return new Quote(token, items, subtotal, shipping, dap, subtotal.add(shipping),
                country.currency(), country.exchangeRate(), country.exchangeRateMargin(), country);
    }

    private Country activeCountry(String code) {
        var country = countries.findByCountryCode(code).filter(this::operational)
                .filter(value -> CURRENCIES.contains(value.getCurrency()))
                .orElseThrow(() -> new InvalidFieldException("shippingAddress.country", "Elige un país activo."));
        return country(country, rates.findByCurrency(country.getCurrency()).orElse(null))
                .orElseThrow(() -> new InvalidFieldException("shippingAddress.country", "El país no tiene una tasa disponible."));
    }

    private boolean operational(CountryRate country) {
        return country.isActive() && (allowDemoRates || (country.getLastVerifiedDate() != null && country.getVerificationSource() != null));
    }

    private Optional<Country> country(CountryRate country, ExchangeRate rate) {
        if (rate == null || rate.getRate().signum() <= 0) return Optional.empty();
        var dapRate = country.getIndirectTaxPercent().add(country.getTariffPercent()).movePointLeft(2);
        return Optional.of(new Country(country.getCountryCode(), country.getCountryName(), country.getCurrency(),
                money(country.getShippingMxn()), rate.getRate(), rate.getMargin(), dapRate, country.getPayerRule(),
                country.getLastVerifiedDate(), country.getVerificationSource(), country.isRequireRegion(), country.isRequirePhone()));
    }

    private static String optional(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }

    private static BigDecimal money(BigDecimal amount) {
        return amount.setScale(2, RoundingMode.HALF_UP);
    }

    String fingerprint(Object value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(mapper.writeValueAsBytes(value)));
        } catch (NoSuchAlgorithmException | JsonProcessingException ex) {
            throw new IllegalStateException("No se pudo generar la huella del checkout.", ex);
        }
    }

    private record Selection(String productId, String size, String color) {}
    private record Price(String sku, BigDecimal unitPrice, int quantity) {}
    private record AcceptedPrice(Request request, List<Price> items, Country country, BigDecimal shipping, BigDecimal dap) {}
}
