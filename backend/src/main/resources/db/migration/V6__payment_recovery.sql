CREATE TABLE payment_recovery (
    order_id BIGINT PRIMARY KEY,
    return_token CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
    expires_at DATETIME(6) NOT NULL,
    start_lease_until DATETIME(6),
    FOREIGN KEY (order_id) REFERENCES orders(id)
);
