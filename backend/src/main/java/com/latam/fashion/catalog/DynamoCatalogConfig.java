package com.latam.fashion.catalog;

import java.net.URI;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.dynamodb.DynamoDbClient;

@Configuration(proxyBeanMethods = false)
class DynamoCatalogConfig {
    @Bean
    DynamoDbClient dynamoDbClient(@Value("${quickui.catalog.endpoint:}") String endpoint,
                                  @Value("${quickui.catalog.region:${AWS_REGION:us-east-1}}") String region) {
        var client = DynamoDbClient.builder().region(Region.of(region)).overrideConfiguration(settings -> settings
                .apiCallAttemptTimeout(Duration.ofSeconds(3)).apiCallTimeout(Duration.ofSeconds(8)));
        if (!endpoint.isBlank()) {
            client.endpointOverride(URI.create(endpoint))
                    .credentialsProvider(StaticCredentialsProvider.create(AwsBasicCredentials.create("local", "local")));
        }
        return client.build();
    }
}
