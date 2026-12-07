package com.latam.fashion.security;

import java.util.Arrays;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.beans.factory.config.BeanFactoryPostProcessor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.core.env.Environment;

@Configuration(proxyBeanMethods = false)
@Profile("!dev | staging")
class StagingConfiguration {
    @Bean
    static BeanFactoryPostProcessor checkStaging(Environment environment) {
        return factory -> {
            String url = environment.getRequiredProperty("spring.datasource.url");
            String app = environment.getRequiredProperty("spring.datasource.username");
            String migrations = environment.getRequiredProperty("SPRING_FLYWAY_USER");
            String password = environment.getRequiredProperty("spring.datasource.password");
            String migrationPassword = environment.getRequiredProperty("SPRING_FLYWAY_PASSWORD");
            if (app.isBlank() || migrations.isBlank() || app.equalsIgnoreCase(migrations)
                    || "root".equalsIgnoreCase(app) || "root".equalsIgnoreCase(migrations)
                    || password.isBlank() || migrationPassword.isBlank() || password.equals(migrationPassword)) {
                throw new IllegalStateException("Configura cuentas MySQL distintas para la aplicación y Flyway.");
            }
            int query = url.indexOf('?');
            Map<String, String> properties = query < 0 ? Map.of() : Arrays.stream(url.substring(query + 1).split("&"))
                    .map(pair -> pair.split("=", 2)).filter(pair -> pair.length == 2)
                    .collect(Collectors.toMap(pair -> pair[0], pair -> pair[1], (first, second) -> ""));
            if (!url.startsWith("jdbc:mysql://") || !"VERIFY_IDENTITY".equals(properties.get("sslMode"))
                    || !"false".equals(properties.get("fallbackToSystemTrustStore"))
                    || !properties.getOrDefault("trustCertificateKeyStoreUrl", "").startsWith("file:")) {
                throw new IllegalStateException("RDS requiere VERIFY_IDENTITY y un almacén explícito con su CA.");
            }
            if (environment.matchesProfiles("dev") || !"127.0.0.1".equals(environment.getProperty("server.address"))) {
                throw new IllegalStateException("El entorno HTTPS exige escucha en loopback y deshabilitar el perfil dev.");
            }
            environment.getRequiredProperty("AWS_REGION");
            environment.getRequiredProperty("QUICKUI_DYNAMODB_TABLE");
        };
    }
}
