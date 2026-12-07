package com.latam.fashion.catalog;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.latam.fashion.api.StorefrontDto.Product;
import com.latam.fashion.api.StorefrontDto.Variant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

class CatalogServiceTest {
    private final DynamoCatalog storage = mock(DynamoCatalog.class);
    private final Inventory inventory = mock(Inventory.class);
    private final CatalogService catalog = new CatalogService(storage, inventory);
    private Product product;
    private Variant soldOut;
    private Variant available;

    @BeforeEach
    void loadFixture() throws Exception {
        var mapper = new ObjectMapper();
        try (var input = new ClassPathResource("contract/examples.json").getInputStream()) {
            var data = mapper.readTree(input);
            product = mapper.treeToValue(data.get("products").get(0), Product.class);
            soldOut = mapper.treeToValue(data.get("variants").get(0), Variant.class);
            available = mapper.treeToValue(data.get("variants").get(1), Variant.class);
        }
    }

    @Test
    void categoryListUsesOneInventoryQueryAndHidesProductsWithoutSkus() {
        var unpublished = new ObjectMapper().convertValue(product,
                new com.fasterxml.jackson.core.type.TypeReference<java.util.Map<String, Object>>() {});
        unpublished.put("id", "no-skus");
        Product absent = new ObjectMapper().convertValue(unpublished, Product.class);
        when(storage.activeProducts("camisetas")).thenReturn(List.of(product, absent));
        when(inventory.forProducts(List.of(product.id(), absent.id()))).thenReturn(List.of(soldOut, available));

        assertThat(catalog.products("camisetas")).singleElement()
                .satisfies(item -> {
                    assertThat(item.id()).isEqualTo(product.id());
                    assertThat(item.sizes()).extracting(size -> size.stock()).containsExactly(0, 6);
                });
        verify(inventory).forProducts(List.of(product.id(), absent.id()));
        verifyNoMoreInteractions(inventory);
    }

    @Test
    void detailKeepsTheExactSoldOutSkuAndRejectsHiddenSubroutes() {
        when(storage.product(product.id())).thenReturn(Optional.of(product), Optional.empty());
        when(inventory.forProducts(List.of(product.id()))).thenReturn(List.of(soldOut, available));

        assertThat(catalog.variants(product.id())).containsExactly(soldOut, available);
        assertThatThrownBy(() -> catalog.reviews(product.id()))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode().value()).isEqualTo(404));
        verify(storage, never()).approvedReviews(product.id());
    }

    @Test
    void publicationRequiresSkuAndRetryingRegistrationReturnsCurrentStock() {
        when(storage.product(product.id())).thenReturn(Optional.of(product));
        assertThatThrownBy(() -> catalog.saveProduct(product))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        error -> assertThat(error.getStatusCode().value()).isEqualTo(409));
        verify(storage, never()).saveProduct(product, false);

        when(inventory.bySku(soldOut.sku())).thenReturn(Optional.of(soldOut));
        assertThat(catalog.registerVariant(product.id(), soldOut.sku(), soldOut.size(), soldOut.color(), 25))
                .isEqualTo(soldOut);
        when(inventory.forProducts(List.of(product.id()))).thenReturn(List.of(soldOut));
        catalog.saveProduct(product);
        verify(storage).saveProduct(product, false);
    }
}
