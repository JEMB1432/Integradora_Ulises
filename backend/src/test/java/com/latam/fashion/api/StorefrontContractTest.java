package com.latam.fashion.api;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.latam.fashion.admin.repository.AdminUserRepository;
import com.latam.fashion.order.controller.OrderController;
import com.latam.fashion.order.controller.PaymentController;
import com.latam.fashion.order.service.OrderService;
import com.latam.fashion.order.service.OrderTracking;
import com.latam.fashion.order.service.SandboxPayments;
import com.latam.fashion.order.service.LookupLimiter;
import com.latam.fashion.security.SecurityConfig;
import com.latam.fashion.buyer.BuyerAccounts;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.context.annotation.Import;
import org.springframework.core.io.ClassPathResource;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@ActiveProfiles("dev")
@WebMvcTest({ContractController.class, OrderController.class, PaymentController.class})
@Import({SecurityConfig.class, LookupLimiter.class})
class StorefrontContractTest {
    private static final String ORDER_REQUEST = """
            {
              "idempotencyKey": "contract-test-key",
              "quoteToken": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
              "checkout": {
                "customerEmail": "comprador@example.test", "customerName": "Comprador", "paymentMethod": "paypal",
                "shippingAddress": {"country": "MX", "street": "Calle 1", "city": "CDMX", "postalCode": "06000"},
                "items": [{"productId": "playera", "size": "M", "color": "Arena", "quantity": 1}]
              }
            }
            """;

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @MockitoBean AdminUserRepository admins;
    @MockitoBean OrderService orderService;
    @MockitoBean OrderTracking tracking;
    @MockitoBean SandboxPayments payments;
    @MockitoBean BuyerAccounts buyers;

    @Test
    void productAndVariantsKeepTheirStorefrontShape() throws Exception {
        var response = mvc.perform(get("/api/contract/products/playera-boxy-neblina"))
                .andExpect(status().isOk()).andReturn().getResponse();
        try (var input = new ClassPathResource("contract/examples.json").getInputStream()) {
            var expected = mapper.readTree(input).get("products").get(0);
            assertThat(mapper.readTree(response.getContentAsByteArray())).isEqualTo(expected);
        }
        mvc.perform(get("/api/contract/products/playera-boxy-neblina/variants"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].sku").value("DEMO-NEBLINA-S-ARENA"))
                .andExpect(jsonPath("$[0].stock").value(0))
                .andExpect(jsonPath("$[1].stock").value(6));
        mvc.perform(get("/api/contract/products/playera-boxy-neblina/reviews"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].status").value("approved"))
                .andExpect(jsonPath("$[0].email").doesNotExist());
    }

    @Test
    void ordersCoverDisplayStatesAndMissingTracking() throws Exception {
        mvc.perform(get("/api/contract/orders"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].status").value("Pendiente de pago"))
                .andExpect(jsonPath("$[0].paymentId").value(""))
                .andExpect(jsonPath("$[0].createdAt").value("2026-12-06T18:30:00Z"))
                .andExpect(jsonPath("$[0].items[0].priceMxn").value(850))
                .andExpect(jsonPath("$[0].shippingAddress.postalCode").value("06000"))
                .andExpect(jsonPath("$[1].status").value("Pagado"))
                .andExpect(jsonPath("$[1].paymentId").value("demo-payment-002"))
                .andExpect(jsonPath("$[2].status").value("Cancelado"))
                .andExpect(jsonPath("$[2].cancellationReason").value("FAILED_EXPIRED"))
                .andExpect(jsonPath("$[3].status").value("En preparación"))
                .andExpect(jsonPath("$[3].trackingNumber").doesNotExist())
                .andExpect(jsonPath("$[3].courier").doesNotExist());
    }

    @Test
    void invalidInputIdentifiesFieldsAndBadJsonHasAStableCode() throws Exception {
        mvc.perform(post("/api/orders").with(csrf()).contentType("application/json")
                        .content(ORDER_REQUEST.replace("\"paypal\"", "\"mercadopago\"")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields['checkout.paymentMethod']").isNotEmpty());
        mvc.perform(post("/api/payments/mercadopago/webhook"))
                .andExpect(status().isGone())
                .andExpect(jsonPath("$.code").value("WEBHOOK_DISABLED"));
        mvc.perform(post("/api/orders").with(csrf()).contentType("application/json")
                        .content(ORDER_REQUEST.replace("\"quantity\": 1", "\"quantity\": 0")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_INPUT"))
                .andExpect(jsonPath("$.message").isNotEmpty())
                .andExpect(jsonPath("$.fields['checkout.items[0].quantity']").isNotEmpty());
        mvc.perform(post("/api/orders").with(csrf()).contentType("application/json")
                        .content(ORDER_REQUEST.replace("\"quantity\": 1", "\"quantity\": 1.5")))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/orders").with(csrf()).contentType("application/json").content("{"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_INPUT"));
    }

    @Test
    void unavailableStockReturnsAConflict() throws Exception {
        when(buyers.current(any())).thenReturn(new BuyerAccounts.Account(1, "comprador@example.test", "Comprador", false));
        when(orderService.createOrder(any(), any(), any())).thenThrow(OrderConflict.STOCK_CONFLICT.failure());

        mvc.perform(post("/api/orders").with(csrf()).contentType("application/json").content(ORDER_REQUEST))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("STOCK_CONFLICT"));
    }

    @Test
    void mismatchedIdempotencyKeyReturnsAConflict() throws Exception {
        when(buyers.current(any())).thenReturn(new BuyerAccounts.Account(1, "comprador@example.test", "Comprador", false));
        when(orderService.createOrder(any(), any(), any())).thenThrow(OrderConflict.IDEMPOTENCY_CONFLICT.failure());

        mvc.perform(post("/api/orders").with(csrf()).contentType("application/json").content(ORDER_REQUEST))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("IDEMPOTENCY_CONFLICT"));
    }

    @Test
    void adminErrorsDistinguishMissingAuthenticationAndMissingRole() throws Exception {
        mvc.perform(get("/api/admin/orders"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("AUTHENTICATION_REQUIRED"));
        mvc.perform(get("/api/admin/orders").with(user("cliente").roles("USER")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACCESS_DENIED"));
    }

    @Test
    void unsignedLegacyWebhookCannotCreditAPayment() throws Exception {
        mvc.perform(post("/api/payments/webhook").contentType("application/json").content("{}"))
                .andExpect(status().isGone())
                .andExpect(jsonPath("$.code").value("WEBHOOK_DISABLED"));
    }
}
