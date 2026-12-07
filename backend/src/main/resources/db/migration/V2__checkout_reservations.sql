ALTER TABLE orders
    ADD COLUMN request_fingerprint CHAR(64),
    ADD COLUMN checkout_snapshot TEXT,
    ADD COLUMN reservation_expires_at DATETIME(6),
    ADD INDEX idx_pending_expiration (status, reservation_expires_at, id);

ALTER TABLE order_items ADD COLUMN presentation_snapshot TEXT;

ALTER TABLE stock_reservations
    ADD COLUMN state VARCHAR(24),
    ADD COLUMN reserved_sku VARCHAR(255) GENERATED ALWAYS AS
        (CASE WHEN state IS NOT NULL THEN sku ELSE NULL END) STORED,
    ADD CONSTRAINT uq_reservation_order_sku UNIQUE (order_id, reserved_sku),
    ADD CONSTRAINT ck_reservation_state CHECK (state IN ('ACTIVE', 'CONFIRMED', 'RELEASED'));

CREATE TABLE payment_reconciliation (
    order_id BIGINT NOT NULL,
    gateway VARCHAR(32) NOT NULL,
    gateway_payment_id VARCHAR(191) NOT NULL,
    amount_mxn DECIMAL(19,2) NOT NULL,
    reason VARCHAR(50) NOT NULL,
    recorded_at DATETIME(6) NOT NULL,
    PRIMARY KEY (gateway, gateway_payment_id),
    FOREIGN KEY (order_id) REFERENCES orders(id)
);
