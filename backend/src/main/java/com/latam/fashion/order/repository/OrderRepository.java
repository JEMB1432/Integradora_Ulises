package com.latam.fashion.order.repository;

import com.latam.fashion.order.model.Order;
import jakarta.persistence.LockModeType;
import java.time.LocalDateTime;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;

@Repository
public interface OrderRepository extends JpaRepository<Order, Long> {
    Optional<Order> findByOrderNumber(String orderNumber);
    Optional<Order> findByIdempotencyKey(String idempotencyKey);
    List<Order> findByCustomerEmailOrderByCreatedAtDesc(String customerEmail, Pageable limit);
    List<Order> findByBuyerIdOrderByCreatedAtDescIdDesc(Long buyerId, Pageable limit);
    Optional<Order> findByBuyerIdAndOrderNumber(Long buyerId, String orderNumber);
    boolean existsByBuyerIdAndStatusAndReservationExpiresAtAfter(Long buyerId, String status, LocalDateTime now);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from Order o where o.id = :id")
    Optional<Order> lockById(Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from Order o where o.orderNumber = :number")
    Optional<Order> lockByNumber(String number);

    @Query("""
            select o.id from Order o where o.status = 'PENDING_PAYMENT' and o.reservationExpiresAt <= :now
            order by o.reservationExpiresAt, o.id
            """)
    List<Long> expiredPendingIds(LocalDateTime now, Pageable limit);
}
