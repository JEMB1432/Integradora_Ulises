package com.latam.fashion.catalog;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.latam.fashion.api.StorefrontDto.Product;
import com.latam.fashion.api.StorefrontDto.Review;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Stream;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Repository;
import software.amazon.awssdk.enhanced.dynamodb.document.EnhancedDocument;
import software.amazon.awssdk.services.dynamodb.DynamoDbClient;
import software.amazon.awssdk.services.dynamodb.model.AttributeValue;
import software.amazon.awssdk.services.dynamodb.model.ConditionalCheckFailedException;

@Repository
public class DynamoCatalog {
    private final DynamoDbClient dynamo;
    private final ObjectMapper mapper;
    private final String table;

    public DynamoCatalog(DynamoDbClient dynamo, ObjectMapper mapper,
                         @Value("${quickui.catalog.table}") String table) {
        this.dynamo = dynamo;
        this.mapper = mapper;
        this.table = table;
    }

    public List<Category> categories() {
        return dynamo.queryPaginator(r -> r.tableName(table).consistentRead(true)
                        .keyConditionExpression("pk = :catalog AND begins_with(sk, :prefix)")
                        .expressionAttributeValues(Map.of(":catalog", text("CATALOG"), ":prefix", text("CATEGORY#"))))
                .items().stream().map(item -> read(item, Category.class)).toList();
    }

    public boolean ready() {
        return "ACTIVE".equals(dynamo.describeTable(request -> request.tableName(table)).table().tableStatusAsString());
    }

    public List<Product> activeProducts(String category) {
        return dynamo.queryPaginator(r -> r.tableName(table).indexName("active-products-by-category")
                        .keyConditionExpression("activeCategory = :category").projectionExpression("pk, sk")
                        .expressionAttributeValues(Map.of(":category", text(category))))
                .items().stream().flatMap(item -> current(item, Product.class).stream())
                .filter(Product::active).filter(product -> category.equals(product.category())).toList();
    }

    public Optional<Product> product(String id) {
        return current(key("PRODUCT#" + id, "PRODUCT"), Product.class);
    }

    public List<Review> approvedReviews(String productId) {
        return dynamo.queryPaginator(r -> r.tableName(table).indexName("reviews-by-product")
                        .scanIndexForward(false)
                        .keyConditionExpression("reviewProduct = :product AND begins_with(reviewSort, :status)")
                        .projectionExpression("pk, sk")
                        .expressionAttributeValues(Map.of(":product", text(productId), ":status", text("approved#"))))
                .items().stream().flatMap(item -> current(item, Review.class).stream())
                .filter(review -> "approved".equals(review.status()) && productId.equals(review.productId()))
                .toList();
    }

    public Stream<Review> adminReviews() {
        return dynamo.scanPaginator(r -> r.tableName(table).consistentRead(true)
                        .filterExpression("begins_with(sk, :prefix)")
                        .expressionAttributeValues(Map.of(":prefix", text("REVIEW#"))))
                .items().stream().map(item -> read(item, Review.class));
    }

    public Optional<Review> review(String product, String id) {
        return current(key("PRODUCT#" + product, "REVIEW#" + id), Review.class);
    }

    public List<Product> adminProducts() {
        return dynamo.scanPaginator(r -> r.tableName(table).consistentRead(true)
                        .filterExpression("sk = :product")
                        .expressionAttributeValues(Map.of(":product", text("PRODUCT"))))
                .items().stream().map(item -> read(item, Product.class))
                .sorted(java.util.Comparator.comparing(Product::name).thenComparing(Product::id)).toList();
    }

    public void saveProduct(Product product, boolean insertOnly) {
        writeProduct(product, insertOnly ? Write.SEED : Write.UPSERT);
    }

    public void createProduct(Product product) {
        try {
            writeProduct(product, Write.CREATE);
        } catch (ConditionalCheckFailedException e) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT,
                    "Ya existe una ficha con ese ID.");
        }
    }

    private void writeProduct(Product product, Write write) {
        var category = new Category(product.category(), product.categoryLabel());
        put(key("CATALOG", "CATEGORY#" + category.id()), category, Map.of(), Write.SEED);
        Map<String, AttributeValue> index = product.active()
                ? Map.of("activeCategory", text(product.category()), "slug", text(product.slug()))
                : Map.of();
        put(key("PRODUCT#" + product.id(), "PRODUCT"), product, index, write);
    }

    public void saveReview(Review review, boolean insertOnly) {
        writeReview(review, insertOnly ? Write.SEED : Write.UPSERT);
    }

    public void moderateReview(Review review) {
        try {
            writeReview(review, Write.MODERATE);
        } catch (ConditionalCheckFailedException e) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT,
                    "La reseña ya fue moderada.");
        }
    }

    private void writeReview(Review review, Write write) {
        put(key("PRODUCT#" + review.productId(), "REVIEW#" + review.id()), review,
                Map.of("reviewProduct", text(review.productId()),
                       "reviewSort", text(review.status() + "#" + review.date() + "#" + review.id())), write);
    }

    private <T> Optional<T> current(Map<String, AttributeValue> key, Class<T> type) {
        var result = dynamo.getItem(r -> r.tableName(table).key(key).consistentRead(true));
        return result.hasItem() ? Optional.of(read(result.item(), type)) : Optional.empty();
    }

    private <T> T read(Map<String, AttributeValue> item, Class<T> type) {
        var json = EnhancedDocument.fromAttributeValueMap(item.get("payload").m()).toJson();
        try {
            return mapper.readValue(json, type);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("El catálogo contiene una ficha inválida.", e);
        }
    }

    private void put(Map<String, AttributeValue> key, Object payload, Map<String, AttributeValue> index,
                     Write write) {
        var item = new HashMap<>(key);
        item.putAll(index);
        try {
            var document = EnhancedDocument.fromJson(mapper.writeValueAsString(payload));
            item.put("payload", AttributeValue.fromM(document.toMap()));
            dynamo.putItem(r -> {
                r.tableName(table).item(item);
                if (write == Write.SEED || write == Write.CREATE) r.conditionExpression("attribute_not_exists(pk)");
                if (write == Write.MODERATE) r.conditionExpression("begins_with(reviewSort, :pending)")
                        .expressionAttributeValues(Map.of(":pending", text("pending#")));
            });
        } catch (ConditionalCheckFailedException e) {
            if (write != Write.SEED) throw e;
        } catch (JsonProcessingException e) {
            throw new IllegalArgumentException("No se pudo guardar la ficha.", e);
        }
    }

    private static Map<String, AttributeValue> key(String pk, String sk) {
        return Map.of("pk", text(pk), "sk", text(sk));
    }

    private static AttributeValue text(String value) {
        return AttributeValue.fromS(value);
    }

    public Category saveFilters(String id, Map<String, String> filters) {
        var key = key("CATALOG", "CATEGORY#" + id);
        var old = current(key, Category.class).orElseThrow(() ->
                new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND));
        var category = new Category(old.id(), old.name(), filters);
        put(key, category, Map.of(), Write.UPSERT);
        return category;
    }

    public record Category(String id, String name, Map<String, String> filters) {
        public Category {
            filters = filters == null ? Map.of("composition", "Composición") : Map.copyOf(filters);
        }

        public Category(String id, String name) {
            this(id, name, null);
        }
    }
    private enum Write { UPSERT, SEED, CREATE, MODERATE }
}
