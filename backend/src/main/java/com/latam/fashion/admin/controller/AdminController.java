package com.latam.fashion.admin.controller;

import com.latam.fashion.admin.AdminAudit;
import com.latam.fashion.api.InvalidFieldException;
import com.latam.fashion.order.model.CountryRate;
import com.latam.fashion.order.model.ExchangeRate;
import com.latam.fashion.order.repository.CountryRateRepository;
import com.latam.fashion.order.repository.ExchangeRateRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/countries")
public class AdminController {
    @org.springframework.beans.factory.annotation.Value("${quickui.checkout.allow-demo-rates:false}")
    private boolean allowDemoRates;
    private static final List<Destination> DESTINATIONS = List.of(
            new Destination("MX", "México", "MXN"), new Destination("CO", "Colombia", "COP"),
            new Destination("CL", "Chile", "CLP"), new Destination("PE", "Perú", "PEN"),
            new Destination("AR", "Argentina", "ARS"));
    private final CountryRateRepository countries;
    private final ExchangeRateRepository rates;

    public AdminController(CountryRateRepository countries, ExchangeRateRepository rates) {
        this.countries = countries;
        this.rates = rates;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<CountryView> countries() {
        return DESTINATIONS.stream().map(destination -> view(destination,
                countries.findByCountryCode(destination.code()).orElseGet(CountryRate::new),
                rates.findByCurrency(destination.currency()).orElseGet(ExchangeRate::new))).toList();
    }

    @PutMapping("/{code}")
    @Transactional
    public CountryView update(@PathVariable String code, @Valid @RequestBody CountryUpdate input) {
        var destination = DESTINATIONS.stream().filter(item -> item.code().equals(code)).findFirst()
                .orElseThrow(() -> new InvalidFieldException("code", "Elige un país admitido."));
        if (input.active() && input.lastVerifiedDate() == null) {
            throw new InvalidFieldException("lastVerifiedDate", "Registra la fecha de verificación para activar el país.");
        }
        String source = input.verificationSource() == null ? null : input.verificationSource().strip();
        if (source != null && !source.isBlank()) {
            try {
                var uri = java.net.URI.create(source);
                if (!"https".equals(uri.getScheme()) || uri.getHost() == null || uri.getUserInfo() != null) {
                    throw new IllegalArgumentException();
                }
            } catch (IllegalArgumentException invalid) {
                throw new InvalidFieldException("verificationSource", "Indica una URL HTTPS para la fuente.");
            }
        } else {
            source = null;
            if (input.active() && !allowDemoRates) {
                throw new InvalidFieldException("verificationSource", "Registra la fuente antes de habilitar el destino.");
            }
        }
        if ("MXN".equals(destination.currency()) && (input.exchangeRate().compareTo(BigDecimal.ONE) != 0
                || input.exchangeRateMargin().signum() != 0)) {
            throw new InvalidFieldException("exchangeRate", "La moneda base MXN usa tasa 1 y margen 0.");
        }
        var country = countries.findByCountryCode(code).orElseGet(CountryRate::new);
        country.setCountryCode(code);
        country.setCountryName(destination.name());
        country.setCurrency(destination.currency());
        country.setShippingMxn(input.shippingMxn());
        country.setIndirectTaxPercent(input.indirectTaxPercent());
        country.setTariffPercent(input.tariffPercent());
        country.setFranchiseUsd(input.franchiseUsd());
        country.setPayerRule("DAP");
        country.setActive(input.active());
        country.setLastVerifiedDate(input.lastVerifiedDate());
        country.setVerificationSource(source);
        if (input.requireRegion() != null) country.setRequireRegion(input.requireRegion());
        if (input.requirePhone() != null) country.setRequirePhone(input.requirePhone());
        countries.save(country);
        var rate = rates.findByCurrency(destination.currency()).orElseGet(ExchangeRate::new);
        rate.setCurrency(destination.currency());
        rate.setRate(input.exchangeRate());
        rate.setMargin(input.exchangeRateMargin());
        rate.setUpdatedAt(LocalDateTime.now(ZoneOffset.UTC));
        rates.save(rate);
        AdminAudit.record("country_rate_updated", code, "shipping=" + input.shippingMxn()
                + ",tax=" + input.indirectTaxPercent() + ",tariff=" + input.tariffPercent()
                + ",franchiseUsd=" + input.franchiseUsd() + ",rate=" + input.exchangeRate()
                + ",margin=" + input.exchangeRateMargin() + ",active=" + input.active()
                + ",verified=" + input.lastVerifiedDate() + ",regionRequired=" + country.isRequireRegion()
                + ",phoneRequired=" + country.isRequirePhone());
        return view(destination, country, rate);
    }

    private CountryView view(Destination destination, CountryRate country, ExchangeRate rate) {
        return new CountryView(destination.code(), destination.name(), destination.currency(), country.getShippingMxn(),
                country.getIndirectTaxPercent(), country.getTariffPercent(), country.getFranchiseUsd(), rate.getRate(),
                rate.getMargin(), country.getCountryCode() != null && country.isActive(), country.getLastVerifiedDate(),
                country.getVerificationSource(), country.isRequireRegion(), country.isRequirePhone());
    }

    private record Destination(String code, String name, String currency) {}

    public record CountryView(String code, String name, String currency, BigDecimal shippingMxn,
                              BigDecimal indirectTaxPercent, BigDecimal tariffPercent, BigDecimal franchiseUsd,
                              BigDecimal exchangeRate, BigDecimal exchangeRateMargin, boolean active,
                              LocalDate lastVerifiedDate, String verificationSource,
                              boolean requireRegion, boolean requirePhone) {}

    public record CountryUpdate(@NotNull @PositiveOrZero @Digits(integer = 12, fraction = 2) BigDecimal shippingMxn,
                                @NotNull @DecimalMin("0") @DecimalMax("100") @Digits(integer = 3, fraction = 4)
                                BigDecimal indirectTaxPercent,
                                @NotNull @DecimalMin("0") @DecimalMax("100") @Digits(integer = 3, fraction = 4)
                                BigDecimal tariffPercent,
                                @NotNull @PositiveOrZero @Digits(integer = 12, fraction = 2) BigDecimal franchiseUsd,
                                @NotNull @Positive @Digits(integer = 11, fraction = 8) BigDecimal exchangeRate,
                                @NotNull @DecimalMin("0") @DecimalMax("1") @Digits(integer = 1, fraction = 8)
                                BigDecimal exchangeRateMargin, @NotNull Boolean active, @PastOrPresent LocalDate lastVerifiedDate,
                                @Size(max = 500) String verificationSource, Boolean requireRegion, Boolean requirePhone) {}
}
