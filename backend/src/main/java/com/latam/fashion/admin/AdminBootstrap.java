package com.latam.fashion.admin;

import java.nio.charset.StandardCharsets;
import java.util.Locale;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "quickui.admin.bootstrap-email")
class AdminBootstrap {
    @Bean
    ApplicationRunner createAdmin(JdbcTemplate jdbc, PasswordEncoder encoder,
                                  @Value("${quickui.admin.bootstrap-email}") String email,
                                  @Value("${quickui.admin.bootstrap-password:}") String password) {
        return args -> {
            String account = email.strip().toLowerCase(Locale.ROOT);
            if (!account.matches("[^\\s@]+@[^\\s@]+") || account.length() > 254
                    || password.length() < 12 || password.getBytes(StandardCharsets.UTF_8).length > 72) {
                throw new IllegalArgumentException("Configura un correo y una contraseña administrativa de 12 a 72 bytes.");
            }
            jdbc.update("""
                    INSERT INTO admin_users (email, password_hash, role) VALUES (?, ?, 'ROLE_ADMIN')
                    ON DUPLICATE KEY UPDATE email = admin_users.email
                    """, account, encoder.encode(password));
        };
    }
}
