package com.latam.fashion.buyer;

import com.latam.fashion.api.StorefrontDto;
import com.latam.fashion.order.service.OrderService;
import com.latam.fashion.order.service.OrderTracking;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/account")
class BuyerController {
    private final BuyerAccounts accounts;
    private final BuyerEmailVerification verification;
    private final BuyerCart cart;
    private final OrderTracking tracking;
    private final OrderService orders;
    private final HttpSessionCsrfTokenRepository csrfTokens = new HttpSessionCsrfTokenRepository();

    BuyerController(BuyerAccounts accounts, BuyerEmailVerification verification, BuyerCart cart,
                    OrderTracking tracking, OrderService orders) {
        this.accounts = accounts;
        this.verification = verification;
        this.cart = cart;
        this.tracking = tracking;
        this.orders = orders;
    }

    @GetMapping("/csrf")
    Map<String, String> csrf(CsrfToken token) {
        return Map.of("headerName", token.getHeaderName(), "token", token.getToken());
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    BuyerAccounts.Account register(@Valid @RequestBody BuyerAccounts.Registration input, HttpServletRequest request,
                                   HttpServletResponse response) {
        var account = accounts.register(input);
        BuyerAccounts.signIn(request, account);
        csrfTokens.saveToken(null, request, response);
        return account;
    }

    @PostMapping("/login")
    BuyerAccounts.Account login(@Valid @RequestBody BuyerAccounts.Credentials input, HttpServletRequest request,
                                HttpServletResponse response) {
        var account = accounts.login(input);
        BuyerAccounts.signIn(request, account);
        csrfTokens.saveToken(null, request, response);
        return account;
    }

    @GetMapping("/session")
    BuyerAccounts.Account session(HttpServletRequest request) { return accounts.current(request); }

    @PutMapping("/profile")
    BuyerAccounts.Account updateProfile(@Valid @RequestBody BuyerAccounts.ProfileUpdate input, HttpServletRequest request) {
        return accounts.updateProfile(request, input);
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void logout(HttpServletRequest request, HttpServletResponse response) {
        var session = request.getSession(false);
        if (session != null) {
            session.removeAttribute(BuyerAccounts.SESSION_ATTRIBUTE);
            request.changeSessionId();
            csrfTokens.saveToken(null, request, response);
        }
    }

    @GetMapping("/cart")
    List<StorefrontDto.CartItem> cart(HttpServletRequest request) { return cart.list(accounts.current(request).id()); }

    @PostMapping("/cart")
    List<StorefrontDto.CartItem> add(@Valid @RequestBody AddItem input, HttpServletRequest request) {
        return cart.change(accounts.current(request).id(), input.sku(), null);
    }

    @PutMapping("/cart")
    List<StorefrontDto.CartItem> update(@Valid @RequestBody UpdateItem input, HttpServletRequest request) {
        return cart.change(accounts.current(request).id(), input.sku(), input.quantity());
    }

    @GetMapping("/orders")
    List<OrderTracking.Purchase> orders(@RequestParam(defaultValue = "0") @Min(0) @Max(10000) int page,
                                        HttpServletRequest request) {
        return tracking.purchases(accounts.current(request).id(), page);
    }

    @GetMapping("/orders/{number}/payment")
    StorefrontDto.Order resume(@PathVariable @Size(max = 255) String number, HttpServletRequest request) {
        return orders.resumeBuyerOrder(accounts.current(request).id(), number)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    @PostMapping("/verification")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void requestVerification(HttpServletRequest request) { verification.request(accounts.current(request)); }

    @PostMapping("/verification/confirm")
    BuyerAccounts.Account verify(@Valid @RequestBody Verification input, HttpServletRequest request) {
        verification.verify(accounts.current(request), input.code());
        return accounts.current(request);
    }

    record AddItem(@NotBlank @Size(max = 191) String sku) {}
    record UpdateItem(@NotBlank @Size(max = 191) String sku, @NotNull @Min(0) @Max(99) Integer quantity) {}
    record Verification(@NotBlank @Pattern(regexp = "[a-f0-9]{32}") String code) {}
}
