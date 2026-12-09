CREATE TABLE buyer_accounts (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(254) COLLATE utf8mb4_0900_bin NOT NULL UNIQUE,
    name VARCHAR(120) NOT NULL,
    password_hash VARCHAR(60) NOT NULL,
    created_at DATETIME(6) NOT NULL,
    verified_at DATETIME(6),
    verification_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin,
    verification_expires_at DATETIME(6),
    verification_requested_at DATETIME(6)
) DEFAULT CHARACTER SET utf8mb4;

CREATE TABLE buyer_cart_items (
    buyer_id BIGINT NOT NULL,
    sku VARCHAR(191) NOT NULL,
    line_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    quantity INT NOT NULL CHECK (quantity BETWEEN 1 AND 99),
    PRIMARY KEY (buyer_id, sku),
    FOREIGN KEY (buyer_id) REFERENCES buyer_accounts(id)
);

ALTER TABLE orders
    ADD COLUMN buyer_id BIGINT,
    ADD CONSTRAINT orders_buyer_fk FOREIGN KEY (buyer_id) REFERENCES buyer_accounts(id),
    ADD INDEX buyer_orders (buyer_id, created_at, id);

ALTER TABLE order_items ADD COLUMN cart_line_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin;
ALTER TABLE order_mail_outbox MODIFY COLUMN order_id BIGINT NULL, ADD COLUMN expires_at DATETIME(6);
