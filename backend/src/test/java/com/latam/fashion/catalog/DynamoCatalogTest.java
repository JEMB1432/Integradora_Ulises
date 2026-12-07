package com.latam.fashion.catalog;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Map;
import java.util.function.Consumer;
import org.junit.jupiter.api.Test;
import software.amazon.awssdk.enhanced.dynamodb.document.EnhancedDocument;
import software.amazon.awssdk.services.dynamodb.DynamoDbClient;
import software.amazon.awssdk.services.dynamodb.model.*;
import software.amazon.awssdk.services.dynamodb.paginators.QueryIterable;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class DynamoCatalogTest {
    private final DynamoDbClient dynamo = mock(DynamoDbClient.class);
    private final DynamoCatalog catalog = new DynamoCatalog(dynamo, new ObjectMapper(), "catalog-test");

    @Test
    void productQueryTraversesPagesAndChecksCurrentVisibility() {
        var hidden = key("PRODUCT#hidden", "PRODUCT");
        var active = key("PRODUCT#visible", "PRODUCT");
        mockQueryPaginator();
        when(dynamo.query(any(QueryRequest.class)))
                .thenReturn(QueryResponse.builder().items(hidden).lastEvaluatedKey(hidden).build(),
                        QueryResponse.builder().items(active).build());
        when(dynamo.getItem(anyConsumer())).thenReturn(
                item("{\"id\":\"hidden\",\"category\":\"camisetas\",\"active\":false}"),
                item("{\"id\":\"visible\",\"category\":\"camisetas\",\"active\":true,\"attributes\":{\"tejido\":\"pima\"}}"));

        assertThat(catalog.activeProducts("camisetas")).singleElement().satisfies(product -> {
            assertThat(product.id()).isEqualTo("visible");
            assertThat(product.attributes()).containsEntry("tejido", "pima");
        });
        verify(dynamo, times(2)).getItem(anyConsumer());
    }

    @Test
    void reviewsOmitEntriesThatWereRejectedAfterIndexing() {
        mockQueryPaginator();
        when(dynamo.query(any(QueryRequest.class))).thenReturn(QueryResponse.builder()
                .items(key("PRODUCT#p1", "REVIEW#r1"), key("PRODUCT#p1", "REVIEW#r2")).build());
        when(dynamo.getItem(anyConsumer())).thenAnswer(call -> {
            Consumer<GetItemRequest.Builder> query = call.getArgument(0);
            var request = GetItemRequest.builder();
            query.accept(request);
            assertThat(request.build().consistentRead()).isTrue();
            String sk = request.build().key().get("sk").s();
            return sk.endsWith("r1")
                    ? item("{\"id\":\"r1\",\"productId\":\"p1\",\"status\":\"rejected\"}")
                    : item("{\"id\":\"r2\",\"productId\":\"p1\",\"status\":\"approved\"}");
        });

        assertThat(catalog.approvedReviews("p1")).extracting(review -> review.id()).containsExactly("r2");
    }

    private void mockQueryPaginator() {
        when(dynamo.queryPaginator(org.mockito.ArgumentMatchers.<Consumer<QueryRequest.Builder>>any()))
                .thenAnswer(call -> {
                    Consumer<QueryRequest.Builder> consumer = call.getArgument(0);
                    var request = QueryRequest.builder();
                    consumer.accept(request);
                    return new QueryIterable(dynamo, request.build());
                });
    }

    private Consumer<GetItemRequest.Builder> anyConsumer() {
        return any();
    }

    private GetItemResponse item(String json) {
        return GetItemResponse.builder().item(Map.of("payload",
                AttributeValue.fromM(EnhancedDocument.fromJson(json).toMap()))).build();
    }

    private Map<String, AttributeValue> key(String pk, String sk) {
        return Map.of("pk", AttributeValue.fromS(pk), "sk", AttributeValue.fromS(sk));
    }
}
