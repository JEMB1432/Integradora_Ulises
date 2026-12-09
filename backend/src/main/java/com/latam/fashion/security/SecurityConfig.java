package com.latam.fashion.security;

import com.latam.fashion.admin.repository.AdminUserRepository;
import com.latam.fashion.api.ApiError;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import java.util.Locale;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    private final AdminUserRepository adminUserRepository;

    public SecurityConfig(AdminUserRepository adminUserRepository) {
        this.adminUserRepository = adminUserRepository;
    }

    @Bean
    public UserDetailsService userDetailsService() {
        return email -> adminUserRepository.findByEmail(email.strip().toLowerCase(Locale.ROOT))
                .map(admin -> new SessionAdmin(admin.getEmail(), admin.getPasswordHash(), admin.getRole()))
                .orElseThrow(() -> new UsernameNotFoundException("Cuenta no encontrada."));
    }

    private static final class SessionAdmin extends User {
        SessionAdmin(String email, String password, String role) {
            super(email, password, java.util.List.of(new org.springframework.security.core.authority.SimpleGrantedAuthority(
                    "ADMIN".equals(role) ? "ROLE_ADMIN" : role)));
        }
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public DaoAuthenticationProvider authenticationProvider() {
        DaoAuthenticationProvider authProvider = new DaoAuthenticationProvider(userDetailsService());
        authProvider.setPasswordEncoder(passwordEncoder());
        return authProvider;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http, ObjectMapper mapper) throws Exception {
        var adminRequests = PathPatternRequestMatcher.withDefaults().matcher("/api/admin/**");
        var paths = PathPatternRequestMatcher.withDefaults();
        var buyerRequests = new org.springframework.security.web.util.matcher.OrRequestMatcher(
                paths.matcher("/api/account/**"), paths.matcher("/api/checkout/quote"), paths.matcher("/api/orders"));
        var audit = org.slf4j.LoggerFactory.getLogger("quickui.admin");
        AuthenticationEntryPoint unauthorized = (request, response, exception) -> {
            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            response.setContentType("application/json");
            mapper.writeValue(response.getOutputStream(),
                    new ApiError("AUTHENTICATION_REQUIRED", "Se requiere iniciar sesión."));
        };
        http
            .addFilterBefore(new StorefrontQuotaFilter(mapper), UsernamePasswordAuthenticationFilter.class)
            .csrf(csrf -> csrf.requireCsrfProtectionMatcher(request ->
                (adminRequests.matches(request) || buyerRequests.matches(request))
                    && !java.util.Set.of("GET", "HEAD", "OPTIONS", "TRACE").contains(request.getMethod())))
            .requestCache(cache -> cache.disable())
            .sessionManagement(session -> session.sessionFixation(fixation -> fixation.newSession()))
            .authorizeHttpRequests(auth -> auth
                .requestMatchers("/api/admin/csrf", "/api/admin/login").permitAll()
                .requestMatchers("/api/admin/**").access((authentication, context) -> {
                    var current = authentication.get();
                    boolean allowed = current.getAuthorities().stream().anyMatch(role -> "ROLE_ADMIN".equals(role.getAuthority()));
                    if (allowed && current.getPrincipal() instanceof SessionAdmin) {
                        allowed = adminUserRepository.findByEmail(current.getName())
                                .filter(admin -> java.util.Set.of("ADMIN", "ROLE_ADMIN").contains(admin.getRole())).isPresent();
                        if (!allowed) {
                            var session = context.getRequest().getSession(false);
                            if (session != null) session.invalidate();
                        }
                    }
                    return new AuthorizationDecision(allowed);
                })
                .requestMatchers("/api/catalog/**", "/api/orders/**", "/api/payments/**", "/api/config/**").permitAll()
                .anyRequest().permitAll()
            )
            .exceptionHandling(errors -> errors
                .authenticationEntryPoint(unauthorized)
                .accessDeniedHandler((request, response, exception) -> {
                    response.setStatus(HttpServletResponse.SC_FORBIDDEN);
                    response.setContentType("application/json");
                    mapper.writeValue(response.getOutputStream(),
                            new ApiError("ACCESS_DENIED", "La solicitud no está autorizada."));
                })
            )
            .formLogin(login -> login.loginPage("/api/admin/login").loginProcessingUrl("/api/admin/login")
                .usernameParameter("email")
                .successHandler((request, response, auth) -> {
                    audit.info("login_success actor={}", auth.getName());
                    response.setStatus(HttpServletResponse.SC_NO_CONTENT);
                })
                .failureHandler((request, response, failure) -> {
                    audit.info("login_failed");
                    unauthorized.commence(request, response, failure);
                }))
            .logout(logout -> logout.logoutUrl("/api/admin/logout").deleteCookies("JSESSIONID")
                .logoutSuccessHandler((request, response, auth) -> response.setStatus(HttpServletResponse.SC_NO_CONTENT)));

        return http.build();
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration authConfig) throws Exception {
        return authConfig.getAuthenticationManager();
    }
}
