package com.latam.fashion.buyer;

import com.latam.fashion.admin.repository.AdminUserRepository;
import com.latam.fashion.order.service.OrderService;
import com.latam.fashion.order.service.OrderTracking;
import com.latam.fashion.security.SecurityConfig;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(BuyerController.class)
@Import({BuyerAccounts.class, SecurityConfig.class})
class BuyerProfileTest {
    @Autowired MockMvc mvc;
    @MockitoBean JdbcTemplate jdbc;
    @MockitoBean AdminUserRepository admins;
    @MockitoBean BuyerEmailVerification verification;
    @MockitoBean BuyerCart cart;
    @MockitoBean OrderTracking tracking;
    @MockitoBean OrderService orders;

    @Test
    void savesTrimmedNameForTheBuyerInSession() throws Exception {
        when(jdbc.query(eq("SELECT id, email, name, verified_at FROM buyer_accounts WHERE id = ?"),
                org.mockito.ArgumentMatchers.<RowMapper<BuyerAccounts.Account>>any(), eq(12L)))
                .thenReturn(List.of(new BuyerAccounts.Account(12, "buyer@example.test", "Nuevo nombre", true)));

        mvc.perform(put("/api/account/profile").with(csrf())
                        .sessionAttr(BuyerAccounts.SESSION_ATTRIBUTE, 12L)
                        .contentType("application/json").content("{\"name\":\"  Nuevo nombre  \"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Nuevo nombre"))
                .andExpect(jsonPath("$.email").value("buyer@example.test"))
                .andExpect(jsonPath("$.emailVerified").value(true));

        verify(jdbc).update("UPDATE buyer_accounts SET name = ? WHERE id = ?", "Nuevo nombre", 12L);
    }

    @Test
    void requiresBuyerSessionAndCsrfAndValidatesName() throws Exception {
        mvc.perform(put("/api/account/profile").with(csrf())
                        .contentType("application/json").content("{\"name\":\"Comprador\"}"))
                .andExpect(status().isUnauthorized());
        mvc.perform(put("/api/account/profile").sessionAttr(BuyerAccounts.SESSION_ATTRIBUTE, 12L)
                        .contentType("application/json").content("{\"name\":\"Comprador\"}"))
                .andExpect(status().isForbidden());
        mvc.perform(put("/api/account/profile").with(csrf()).sessionAttr(BuyerAccounts.SESSION_ATTRIBUTE, 12L)
                        .contentType("application/json").content("{\"name\":\"   \"}"))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(jdbc);
    }
}
