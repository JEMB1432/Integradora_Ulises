package com.latam.fashion.order.repository;

import com.latam.fashion.order.model.StockReservation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface StockReservationRepository extends JpaRepository<StockReservation, Long> {
    List<StockReservation> findByOrderIdAndStateOrderBySku(Long orderId, StockReservation.State state);
}
