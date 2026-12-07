package com.latam.fashion.order.service;

import com.latam.fashion.order.repository.OrderRepository;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
class ReservationExpiration {
    private static final Logger LOG = LoggerFactory.getLogger(ReservationExpiration.class);
    private final OrderRepository orders;
    private final ReservationService reservations;

    ReservationExpiration(OrderRepository orders, ReservationService reservations) {
        this.orders = orders;
        this.reservations = reservations;
    }

    @Scheduled(fixedDelayString = "${quickui.checkout.expiration-interval-ms:15000}")
    void expire() {
        var now = LocalDateTime.now(ZoneOffset.UTC);
        for (Long id : orders.expiredPendingIds(now, PageRequest.of(0, 100))) {
            try {
                reservations.expire(id, now);
            } catch (RuntimeException ex) {
                LOG.error("No se pudo liberar la reserva del pedido {}.", id, ex);
            }
        }
    }
}
