package com.latam.fashion.order.service;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@Profile("staging")
class OperationsChecks {
    private static final org.slf4j.Logger LOG = LoggerFactory.getLogger(OperationsChecks.class);
    private final JdbcTemplate jdbc;
    private final PaymentSettings payments;
    private final boolean mailConfigured;

    OperationsChecks(JdbcTemplate jdbc, PaymentSettings payments, @Value("${quickui.mail.sender:}") String sender) {
        this.jdbc = jdbc;
        this.payments = payments;
        this.mailConfigured = !sender.isBlank();
    }

    @Scheduled(fixedDelay = 300_000)
    void check() {
        if (payments.availableMethods().isEmpty()) alert("payment_methods_missing", 1);
        if (!mailConfigured) alert("mail_configuration_missing", 1);
        var now = LocalDateTime.now(ZoneOffset.UTC);
        try {
            alert("mail_queue_delayed", count("""
                    SELECT COUNT(*) FROM order_mail_outbox
                    WHERE status IN ('PENDING', 'ACCEPTED') AND next_attempt_at < ?
                    """, now.minusMinutes(10)));
            alert("mail_failed", count("""
                    SELECT COUNT(*) FROM order_mail_outbox WHERE status = 'FAILED' AND updated_at >= ?
                    """, now.minusHours(1)));
            alert("expired_reservations", count("""
                    SELECT COUNT(*) FROM orders WHERE status = 'PENDING_PAYMENT' AND reservation_expires_at < ?
                    """, now.minusMinutes(2)));
            alert("payment_reconciliation_open", count("""
                    SELECT COUNT(*) FROM payment_reconciliation WHERE status = 'OPEN'
                    """));
        } catch (org.springframework.dao.DataAccessException failure) {
            alert("database_unavailable", 1);
        }
    }

    private long count(String sql, Object... values) {
        return jdbc.queryForObject(sql, Long.class, values);
    }

    private void alert(String type, long count) {
        if (count > 0) LOG.warn("operational_alert type={} count={}", type, count);
    }
}
