package com.latam.fashion.order.service;

import com.fasterxml.jackson.databind.JsonNode;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

@Component
class OrderMailSender {
    private final JdbcTemplate jdbc;
    private final RestClient client;
    private final String sender;
    private final String apiKey;

    @Autowired
    OrderMailSender(JdbcTemplate jdbc, RestClient.Builder builder,
                    @Value("${quickui.mail.sender:}") String sender,
                    @Value("${quickui.mail.api-key:}") String apiKey) {
        this(jdbc, GatewayHttp.client(builder, "https://api.resend.com").build(), sender, apiKey);
    }

    OrderMailSender(JdbcTemplate jdbc, RestClient client, String sender, String apiKey) {
        this.jdbc = jdbc;
        this.client = client;
        this.sender = sender;
        this.apiKey = apiKey;
        if (sender.isBlank() != apiKey.isBlank() || (!sender.isBlank() && !sender.matches("[^\\s@<>]+@[^\\s@<>]+\\.[^\\s@<>]+"))) {
            throw new IllegalArgumentException("Configura el remitente verificado y la clave de Resend juntos.");
        }
    }

    @Scheduled(fixedDelayString = "${quickui.mail.interval-ms:30000}")
    void dispatch() {
        if (sender.isBlank() || apiKey.isBlank()) return;
        LocalDateTime now = now();
        jdbc.update("""
                UPDATE order_mail_outbox SET status = 'FAILED', last_error = 'VERIFICATION_EXPIRED', message = '', updated_at = ?
                WHERE order_id IS NULL AND status IN ('PENDING', 'FAILED') AND message <> '' AND expires_at <= ?
                  AND (lease_until IS NULL OR lease_until <= ?)
                """, now, now, now);
        jdbc.update("""
                UPDATE order_mail_outbox SET status = 'FAILED', last_error = 'RETRY_WINDOW_EXPIRED', updated_at = ?
                WHERE status = 'PENDING' AND first_attempt_at <= ? AND (lease_until IS NULL OR lease_until <= ?)
                """, now, now.minusHours(23), now);
        var messages = jdbc.query("""
                SELECT event_key, recipient, subject, message, attempts
                FROM order_mail_outbox WHERE status = 'PENDING' AND next_attempt_at <= ?
                  AND (lease_until IS NULL OR lease_until <= ?)
                ORDER BY next_attempt_at, event_key LIMIT 20
                """, (row, index) -> new Mail(row.getString(1), row.getString(2), row.getString(3),
                row.getString(4), row.getInt(5)), now, now);
        messages.forEach(this::send);
        updateDelivery();
    }

    private void send(Mail mail) {
        var at = now();
        int attempt = mail.attempts() + 1;
        if (jdbc.update("""
                UPDATE order_mail_outbox SET lease_until = ?, attempts = ?, first_attempt_at = COALESCE(first_attempt_at, ?),
                    updated_at = ?
                WHERE event_key = ? AND status = 'PENDING' AND attempts = ? AND next_attempt_at <= ?
                  AND (lease_until IS NULL OR lease_until <= ?)
                  AND (expires_at IS NULL OR expires_at > ?)
                  AND (first_attempt_at IS NULL OR first_attempt_at > ?)
                """, at.plusMinutes(2), attempt, at, at, mail.key(), mail.attempts(), at, at, at, at.minusHours(23)) != 1) return;
        try {
            var result = client.post().uri("/emails").headers(h -> h.setBearerAuth(apiKey))
                    .header("Idempotency-Key", mail.key())
                    .body(Map.of("from", sender, "to", List.of(mail.recipient()), "subject", mail.subject(), "text", mail.text()))
                    .retrieve().body(JsonNode.class);
            String id = result == null ? "" : result.path("id").asText();
            if (id.isBlank()) {
                retry(mail, attempt, "MISSING_PROVIDER_ID", false);
                return;
            }
            var sentAt = now();
            jdbc.update("""
                    UPDATE order_mail_outbox SET status = 'ACCEPTED', provider_id = ?, lease_until = NULL,
                        last_error = NULL, updated_at = ?, next_attempt_at = ?,
                        message = CASE WHEN order_id IS NULL THEN '' ELSE message END
                    WHERE event_key = ? AND attempts = ? AND status = 'PENDING'
                    """, id, sentAt, sentAt.plusMinutes(2), mail.key(), attempt);
        } catch (RestClientResponseException ex) {
            int status = ex.getStatusCode().value();
            retry(mail, attempt, "HTTP_" + status, status == 400 || status == 422);
        } catch (RestClientException ex) {
            retry(mail, attempt, "TRANSPORT_ERROR", false);
        }
    }

    private void retry(Mail mail, int attempt, String error, boolean permanent) {
        var at = now();
        jdbc.update("""
                UPDATE order_mail_outbox SET status = ?, last_error = ?, next_attempt_at = ?,
                    updated_at = ?, lease_until = NULL
                WHERE event_key = ? AND attempts = ? AND status = 'PENDING'
                """, permanent || attempt >= 10 ? "FAILED" : "PENDING", error,
                at.plusMinutes(1L << Math.min(attempt - 1, 7)), at, mail.key(), attempt);
    }

    private void updateDelivery() {
        var at = now();
        var messages = jdbc.query("""
                SELECT event_key, provider_id FROM order_mail_outbox
                WHERE status = 'ACCEPTED' AND next_attempt_at <= ? ORDER BY next_attempt_at, event_key LIMIT 20
                """, (row, index) -> Map.entry(row.getString(1), row.getString(2)), at);
        for (var message : messages) {
            var next = now().plusMinutes(15);
            if (jdbc.update("""
                    UPDATE order_mail_outbox SET next_attempt_at = ? WHERE event_key = ?
                    AND status = 'ACCEPTED' AND next_attempt_at <= ?
                    """, next, message.getKey(), at) != 1) continue;
            try {
                var result = client.get().uri("/emails/{id}", message.getValue()).headers(h -> h.setBearerAuth(apiKey))
                        .retrieve().body(JsonNode.class);
                String event = result == null ? "" : result.path("last_event").asText();
                boolean failed = Set.of("bounced", "complained", "failed", "suppressed", "canceled").contains(event);
                if (failed || Set.of("delivered", "opened", "clicked").contains(event)) {
                    jdbc.update("""
                            UPDATE order_mail_outbox SET status = ?, last_error = ?, updated_at = ?
                            WHERE event_key = ? AND status = 'ACCEPTED'
                            """, failed ? "FAILED" : "DELIVERED", failed ? event : null, now(), message.getKey());
                }
            } catch (RestClientException ex) {
                jdbc.update("""
                        UPDATE order_mail_outbox SET last_error = 'DELIVERY_LOOKUP_ERROR', updated_at = ?
                        WHERE event_key = ? AND status = 'ACCEPTED'
                        """, now(), message.getKey());
            }
        }
    }

    private LocalDateTime now() {
        return LocalDateTime.now(ZoneOffset.UTC);
    }

    private record Mail(String key, String recipient, String subject, String text, int attempts) {}
}
