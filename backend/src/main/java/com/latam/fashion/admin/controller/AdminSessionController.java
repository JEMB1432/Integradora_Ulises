package com.latam.fashion.admin.controller;

import java.security.Principal;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin")
public class AdminSessionController {
    @GetMapping("/csrf")
    public Csrf csrf(CsrfToken token) {
        return new Csrf(token.getHeaderName(), token.getToken());
    }

    @GetMapping("/session")
    public Session session(Principal principal) {
        return new Session(principal.getName());
    }

    public record Csrf(String headerName, String token) {}
    public record Session(String email) {}
}
