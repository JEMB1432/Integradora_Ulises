ALTER TABLE orders ADD INDEX idx_order_customer_created (customer_email, created_at);

CREATE TABLE order_events (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    order_id BIGINT NOT NULL,
    status VARCHAR(32) NOT NULL,
    occurred_at DATETIME(6) NOT NULL,
    note VARCHAR(255) NOT NULL,
    INDEX idx_order_events (order_id, occurred_at, id),
    FOREIGN KEY (order_id) REFERENCES orders(id)
);
