package com.latam.fashion.buyer;

import com.latam.fashion.api.RateLimited;
import com.latam.fashion.api.InvalidFieldException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.HexFormat;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
class BuyerEmailVerification {
    private final JdbcTemplate jdbc;
    private final boolean configured;
    private final SecureRandom random = new SecureRandom();

    BuyerEmailVerification(JdbcTemplate jdbc, @Value("${quickui.mail.sender:}") String sender,
                           @Value("${quickui.mail.api-key:}") String apiKey) {
        this.jdbc = jdbc;
        configured = !sender.isBlank() && !apiKey.isBlank();
    }

    @Transactional
    public void request(BuyerAccounts.Account account) {
        if (account.emailVerified()) return;
        if (!configured) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                "La verificación por correo aún no está disponible.");
        byte[] bytes = new byte[16];
        random.nextBytes(bytes);
        String code = HexFormat.of().formatHex(bytes);
        var now = BuyerAccounts.now();
        int changed = jdbc.update("""
                UPDATE buyer_accounts SET verification_hash = ?, verification_expires_at = ?, verification_requested_at = ?
                WHERE id = ? AND verified_at IS NULL
                  AND (verification_requested_at IS NULL OR verification_requested_at <= ?)
                """, hash(code), now.plusMinutes(15), now, account.id(), now.minusMinutes(1));
        if (changed == 0) throw new RateLimited(60);
        jdbc.update("""
                INSERT INTO order_mail_outbox (event_key, recipient, subject, message, next_attempt_at, updated_at, expires_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """, UUID.randomUUID().toString(), account.email(), "Verifica tu correo de AURA",
                "Pega este código en Mis compras para vincular tu historial. Vence en 15 minutos.\n\n" + code,
                now, now, now.plusMinutes(15));
    }

    @Transactional
    public void verify(BuyerAccounts.Account account, String code) {
        var now = BuyerAccounts.now();
        if (jdbc.update("""
                UPDATE buyer_accounts SET verified_at = ?, verification_hash = NULL, verification_expires_at = NULL
                WHERE id = ? AND verified_at IS NULL AND verification_hash = ? AND verification_expires_at > ?
                """, now, account.id(), hash(code), now) != 1) {
            throw new InvalidFieldException("code", "El código no coincide o ya venció.");
        }
        jdbc.update("""
                UPDATE orders SET buyer_id = ?
                WHERE buyer_id IS NULL AND status <> 'PENDING_PAYMENT'
                  AND CAST(LOWER(TRIM(customer_email)) AS BINARY) = CAST(? AS BINARY)
                """, account.id(), account.email());
    }

    private static String hash(String code) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(code.getBytes(StandardCharsets.US_ASCII)));
        } catch (NoSuchAlgorithmException unavailable) {
            throw new IllegalStateException(unavailable);
        }
    }
}
