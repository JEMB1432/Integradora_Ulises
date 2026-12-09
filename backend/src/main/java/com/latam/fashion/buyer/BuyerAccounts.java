package com.latam.fashion.buyer;

import com.latam.fashion.api.InvalidFieldException;
import com.latam.fashion.api.RateLimited;
import com.latam.fashion.security.RequestQuota;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Locale;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class BuyerAccounts {
    public static final String SESSION_ATTRIBUTE = BuyerAccounts.class.getName() + ".id";
    private final JdbcTemplate jdbc;
    private final PasswordEncoder encoder;
    private final String dummyHash;
    private final RequestQuota loginByEmail = new RequestQuota(Duration.ofMinutes(10), 10);

    public BuyerAccounts(JdbcTemplate jdbc, PasswordEncoder encoder) {
        this.jdbc = jdbc;
        this.encoder = encoder;
        this.dummyHash = encoder.encode(java.util.UUID.randomUUID().toString());
    }

    Account register(Registration input) {
        if (input.password().length() < 15 || input.password().getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new InvalidFieldException("password", "Usa al menos 15 caracteres y hasta 72 bytes.");
        }
        String email = normalizeEmail(input.email());
        try {
            jdbc.update("""
                    INSERT INTO buyer_accounts (email, name, password_hash, created_at) VALUES (?, ?, ?, ?)
                    """, email, input.name().strip(), encoder.encode(input.password()), now());
        } catch (DuplicateKeyException duplicate) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Ya existe una cuenta con ese correo. Inicia sesión.");
        }
        return find(email).account();
    }

    Account login(Credentials input) {
        String email = normalizeEmail(input.email());
        long retry = loginByEmail.consume(email);
        if (retry > 0) throw new RateLimited(retry);
        var stored = find(email);
        if (input.password().getBytes(StandardCharsets.UTF_8).length > 72
                || !encoder.matches(input.password(), stored == null ? dummyHash : stored.hash()) || stored == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "El correo o la contraseña son incorrectos.");
        }
        return stored.account();
    }

    public Account current(HttpServletRequest request) {
        return load(currentId(request));
    }

    Account updateProfile(HttpServletRequest request, ProfileUpdate input) {
        long id = currentId(request);
        jdbc.update("UPDATE buyer_accounts SET name = ? WHERE id = ?", input.name().strip(), id);
        return load(id);
    }

    private static long currentId(HttpServletRequest request) {
        var session = request.getSession(false);
        if (session == null || !(session.getAttribute(SESSION_ATTRIBUTE) instanceof Long id)) throw unauthorized();
        return id;
    }

    private Account load(long id) {
        return jdbc.query("SELECT id, email, name, verified_at FROM buyer_accounts WHERE id = ?",
                (row, index) -> profile(row), id).stream().findFirst().orElseThrow(BuyerAccounts::unauthorized);
    }

    static void signIn(HttpServletRequest request, Account account) {
        var session = request.getSession(true);
        request.changeSessionId();
        session.setAttribute(SESSION_ATTRIBUTE, account.id());
    }

    private StoredAccount find(String email) {
        return jdbc.query("SELECT id, email, name, verified_at, password_hash FROM buyer_accounts WHERE email = ?",
                (row, index) -> new StoredAccount(profile(row), row.getString("password_hash")), email)
                .stream().findFirst().orElse(null);
    }

    private static Account profile(java.sql.ResultSet row) throws java.sql.SQLException {
        return new Account(row.getLong("id"), row.getString("email"), row.getString("name"),
                row.getTimestamp("verified_at") != null);
    }

    private static ResponseStatusException unauthorized() {
        return new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Inicia sesión para continuar.");
    }

    static String normalizeEmail(String email) { return email.strip().toLowerCase(Locale.ROOT); }
    static LocalDateTime now() { return LocalDateTime.now(ZoneOffset.UTC); }

    public record Account(long id, String email, String name, boolean emailVerified) {}
    private record StoredAccount(Account account, String hash) {}
    public record Registration(@NotBlank @Size(max = 120) String name, @NotBlank @Email @Size(max = 254) String email,
                               @NotBlank @Size(max = 72) String password) {}
    public record Credentials(@NotBlank @Email @Size(max = 254) String email, @NotBlank @Size(max = 72) String password) {}
    public record ProfileUpdate(@NotBlank @Size(max = 120) String name) {}
}
