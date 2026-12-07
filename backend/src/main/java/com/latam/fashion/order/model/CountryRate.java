package com.latam.fashion.order.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "country_rates")
public class CountryRate {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String countryCode; // e.g., MX, CO, CL, PE, AR

    @Column(nullable = false)
    private String countryName;

    @Column(nullable = false)
    private String currency; // e.g., MXN, COP, CLP, PEN, ARS

    @Column(nullable = false)
    private BigDecimal indirectTaxPercent; // e.g., 16.00

    @Column(nullable = false)
    private BigDecimal tariffPercent; // e.g., 0.00

    @Column(nullable = false)
    private BigDecimal franchiseUsd; // e.g., 400.00

    @Column(nullable = false)
    private String payerRule; // DAP

    private boolean active = true;

    @Column(nullable = false)
    private BigDecimal shippingMxn;

    private LocalDate lastVerifiedDate;
    @Column(length = 500)
    private String verificationSource;
    private boolean requireRegion = true;
    private boolean requirePhone = true;

    public CountryRate() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getCountryCode() { return countryCode; }
    public void setCountryCode(String countryCode) { this.countryCode = countryCode; }
    public String getCountryName() { return countryName; }
    public void setCountryName(String countryName) { this.countryName = countryName; }
    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }
    public BigDecimal getIndirectTaxPercent() { return indirectTaxPercent; }
    public void setIndirectTaxPercent(BigDecimal indirectTaxPercent) { this.indirectTaxPercent = indirectTaxPercent; }
    public BigDecimal getTariffPercent() { return tariffPercent; }
    public void setTariffPercent(BigDecimal tariffPercent) { this.tariffPercent = tariffPercent; }
    public BigDecimal getFranchiseUsd() { return franchiseUsd; }
    public void setFranchiseUsd(BigDecimal franchiseUsd) { this.franchiseUsd = franchiseUsd; }
    public String getPayerRule() { return payerRule; }
    public void setPayerRule(String payerRule) { this.payerRule = payerRule; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public BigDecimal getShippingMxn() { return shippingMxn; }
    public void setShippingMxn(BigDecimal shippingMxn) { this.shippingMxn = shippingMxn; }
    public LocalDate getLastVerifiedDate() { return lastVerifiedDate; }
    public void setLastVerifiedDate(LocalDate lastVerifiedDate) { this.lastVerifiedDate = lastVerifiedDate; }
    public String getVerificationSource() { return verificationSource; }
    public void setVerificationSource(String verificationSource) { this.verificationSource = verificationSource; }
    public boolean isRequireRegion() { return requireRegion; }
    public void setRequireRegion(boolean requireRegion) { this.requireRegion = requireRegion; }
    public boolean isRequirePhone() { return requirePhone; }
    public void setRequirePhone(boolean requirePhone) { this.requirePhone = requirePhone; }
}
