package com.latam.fashion.api;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.latam.fashion.api.StorefrontDto.*;
import org.springframework.context.annotation.Profile;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.util.List;

@Profile("dev")
@RestController
@RequestMapping("/api/contract")
public class ContractController {
    private final Examples examples;

    public ContractController(ObjectMapper mapper) throws IOException {
        try (var input = new ClassPathResource("contract/examples.json").getInputStream()) {
            examples = mapper.readValue(input, Examples.class);
        }
    }

    @GetMapping("/products")
    public List<Product> products() {
        return examples.products();
    }

    @GetMapping("/products/{id}")
    public Product product(@PathVariable String id) {
        return examples.products().stream().filter(product -> product.id().equals(id)).findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    @GetMapping("/products/{id}/variants")
    public List<Variant> variants(@PathVariable String id) {
        product(id);
        return examples.variants().stream().filter(variant -> variant.productId().equals(id)).toList();
    }

    @GetMapping("/products/{id}/reviews")
    public List<Review> reviews(@PathVariable String id) {
        product(id);
        return examples.reviews().stream().filter(review -> review.productId().equals(id))
                .filter(review -> "approved".equals(review.status())).toList();
    }

    @GetMapping("/orders")
    public List<Order> orders() {
        return examples.orders();
    }

    private record Examples(List<Product> products, List<Variant> variants, List<Review> reviews,
                            List<Order> orders) {}
}
