package com.latam.fashion.order.repository;

import com.latam.fashion.order.model.CountryRate;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.Optional;

@Repository
public interface CountryRateRepository extends JpaRepository<CountryRate, Long> {
    Optional<CountryRate> findByCountryCode(String countryCode);
}
