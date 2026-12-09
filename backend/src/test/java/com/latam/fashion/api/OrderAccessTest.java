package com.latam.fashion.api;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.latam.fashion.admin.controller.AdminOrderController;
import com.latam.fashion.admin.controller.AdminSessionController;
import com.latam.fashion.admin.model.AdminUser;
import com.latam.fashion.admin.repository.AdminUserRepository;
import com.latam.fashion.order.controller.OrderController;
import com.latam.fashion.order.dto.OrderViews.Tracking;
import com.latam.fashion.order.service.AdminOrders;
import com.latam.fashion.order.service.LookupLimiter;
import com.latam.fashion.order.service.OrderService;
import com.latam.fashion.order.service.OrderTracking;
import com.latam.fashion.security.SecurityConfig;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.context.annotation.Import;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest({OrderController.class, AdminSessionController.class, AdminOrderController.class})
@Import({SecurityConfig.class, LookupLimiter.class})
class OrderAccessTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired PasswordEncoder encoder;
    @MockitoBean AdminUserRepository accounts;
    @MockitoBean OrderService checkout;
    @MockitoBean OrderTracking tracking;
    @MockitoBean AdminOrders adminOrders;
    @MockitoBean com.latam.fashion.buyer.BuyerAccounts buyers;

    @Test
    void lookupRequiresBothFieldsAndOldPublicReadsAreGone() throws Exception {
        when(tracking.lookup("ORD-123456", "comprador@example.test"))
                .thenReturn(Optional.of(new Tracking("ORD-123456", "Enviado", "Paquetería", "GUIA-123", null, null, List.of())));

        mvc.perform(get("/api/orders/history").param("email", "comprador@example.test"))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/orders/ORD-123456")).andExpect(status().isNotFound());
        mvc.perform(post("/api/orders/lookup").contentType("application/json").content("{\"orderNumber\":\"ORD-123456\"}"))
                .andExpect(status().isBadRequest()).andExpect(header().string("Cache-Control", containsString("no-store")));
        mvc.perform(post("/api/orders/lookup").contentType("application/json")
                        .content("{\"orderNumber\":\" ord-123456 \",\"email\":\" comprador@example.test \"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.trackingNumber").value("GUIA-123"))
                .andExpect(jsonPath("$.customerEmail").doesNotExist()).andExpect(jsonPath("$.shippingAddress").doesNotExist())
                .andExpect(header().string("Cache-Control", containsString("no-store")));
        String wrongEmail = missing("ORD-123456", "otro@example.test");
        assertThat(missing("ORD-654321", "comprador@example.test")).isEqualTo(wrongEmail);
    }

    @Test
    void lookupIsRateLimitedPerClientAndPerOrder() throws Exception {
        for (int attempt = 0; attempt < 10; attempt++) {
            mvc.perform(post("/api/orders/lookup").with(request -> {
                        request.setRemoteAddr("192.0.2.10");
                        return request;
                    }).contentType("application/json").content(body("ORD-THROTTLE", "comprador@example.test")))
                    .andExpect(status().isNotFound());
        }
        mvc.perform(post("/api/orders/lookup").with(request -> {
                    request.setRemoteAddr("192.0.2.10");
                    return request;
                }).contentType("application/json").content(body("OTHER-NUMBER", "comprador@example.test")))
                .andExpect(status().isTooManyRequests()).andExpect(header().exists("Retry-After"))
                .andExpect(header().string("Cache-Control", containsString("no-store")));
        for (int attempt = 11; attempt <= 31; attempt++) {
            String address = "192.0.2." + attempt;
            mvc.perform(post("/api/orders/lookup").with(request -> {
                        request.setRemoteAddr(address);
                        return request;
                    }).contentType("application/json").content(body("ORD-THROTTLE", "comprador@example.test")))
                    .andExpect(attempt <= 30 ? status().isNotFound() : status().isTooManyRequests());
        }
    }

    @Test
    void adminRequiresABcryptLoginRoleSessionAndCsrf() throws Exception {
        String email = "operaciones@example.test";
        String password = "integration-test-password";
        var admin = new AdminUser();
        admin.setEmail(email);
        admin.setPasswordHash(encoder.encode(password));
        admin.setRole("ROLE_ADMIN");
        when(accounts.findByEmail(email)).thenReturn(Optional.of(admin));

        mvc.perform(get("/api/admin/orders")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/admin/orders").with(httpBasic(email, password))).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/admin/orders").with(user("cliente").roles("USER"))).andExpect(status().isForbidden());
        mvc.perform(post("/api/admin/login").param("email", email).param("password", password))
                .andExpect(status().isForbidden());

        var csrf = mvc.perform(get("/api/admin/csrf")).andExpect(status().isOk()).andReturn();
        var session = (MockHttpSession) csrf.getRequest().getSession(false);
        String before = session.getId();
        var token = mapper.readTree(csrf.getResponse().getContentAsByteArray());
        var login = mvc.perform(post("/api/admin/login").session(session)
                        .with(request -> {
                            request.setRequestedSessionId(before);
                            request.setRequestedSessionIdValid(true);
                            return request;
                        })
                        .header(token.path("headerName").asText(), token.path("token").asText())
                        .param("email", " OPERACIONES@example.test ").param("password", password))
                .andExpect(status().isNoContent()).andReturn();
        session = (MockHttpSession) login.getRequest().getSession(false);
        assertThat(session.getId()).isNotEqualTo(before);
        mvc.perform(get("/api/admin/session").session(session)).andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(email)).andExpect(header().string("Cache-Control", containsString("no-store")));
        mvc.perform(get("/api/admin/orders").session(session)).andExpect(status().isOk());
        mvc.perform(post("/api/admin/orders/search").session(session)
                        .contentType("application/json").content("{\"email\":\"comprador@example.test\"}"))
                .andExpect(status().isForbidden());

        var fresh = mvc.perform(get("/api/admin/csrf").session(session)).andReturn().getResponse();
        var authenticatedToken = mapper.readTree(fresh.getContentAsByteArray());
        mvc.perform(post("/api/admin/orders/search").session(session)
                        .header(authenticatedToken.path("headerName").asText(), authenticatedToken.path("token").asText())
                        .contentType("application/json").content("{\"email\":\"comprador@example.test\"}"))
                .andExpect(status().isOk());
        mvc.perform(post("/api/admin/logout").session(session)).andExpect(status().isForbidden());
        mvc.perform(post("/api/admin/logout").session(session)
                        .header(authenticatedToken.path("headerName").asText(), authenticatedToken.path("token").asText()))
                .andExpect(status().isNoContent());
        assertThat(session.isInvalid()).isTrue();
    }

    private String missing(String number, String email) throws Exception {
        return mvc.perform(post("/api/orders/lookup").contentType("application/json").content(body(number, email)))
                .andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("ORDER_NOT_FOUND"))
                .andReturn().getResponse().getContentAsString();
    }

    private String body(String number, String email) throws Exception {
        return mapper.writeValueAsString(new com.latam.fashion.order.dto.OrderViews.Lookup(email, number));
    }
}
