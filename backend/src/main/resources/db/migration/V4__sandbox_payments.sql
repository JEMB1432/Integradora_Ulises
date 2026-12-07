ALTER TABLE payments DROP INDEX idx_gateway_payment_id,
    ADD UNIQUE INDEX idx_gateway_payment (gateway, gateway_payment_id);

CREATE TABLE payment_checkouts (
    order_id BIGINT PRIMARY KEY,
    gateway VARCHAR(32) NOT NULL,
    provider_order_id VARCHAR(191) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    approval_url VARCHAR(2048) NOT NULL,
    UNIQUE (gateway, provider_order_id),
    FOREIGN KEY (order_id) REFERENCES orders(id)
);

CREATE TABLE payment_attempts (
    gateway VARCHAR(32) NOT NULL,
    provider_payment_id VARCHAR(191) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    order_id BIGINT NOT NULL,
    status VARCHAR(32) NOT NULL,
    updated_at DATETIME(6) NOT NULL,
    PRIMARY KEY (gateway, provider_payment_id),
    INDEX (order_id, updated_at),
    FOREIGN KEY (order_id) REFERENCES orders(id)
);

CREATE TABLE payment_webhook_events (
    gateway VARCHAR(32) NOT NULL,
    provider_event_id VARCHAR(191) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    order_id BIGINT NOT NULL,
    received_at DATETIME(6) NOT NULL,
    PRIMARY KEY (gateway, provider_event_id),
    FOREIGN KEY (order_id) REFERENCES orders(id)
);
