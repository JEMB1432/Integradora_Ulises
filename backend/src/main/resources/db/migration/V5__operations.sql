CREATE TABLE order_mail_outbox (
    event_key CHAR(36) PRIMARY KEY,
    order_id BIGINT NOT NULL,
    recipient VARCHAR(254) NOT NULL,
    subject VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'PENDING',
    attempts INT NOT NULL DEFAULT 0,
    first_attempt_at DATETIME(6),
    next_attempt_at DATETIME(6) NOT NULL,
    lease_until DATETIME(6),
    provider_id VARCHAR(191),
    last_error VARCHAR(120),
    updated_at DATETIME(6) NOT NULL,
    INDEX idx_order_mail_queue (status, next_attempt_at),
    INDEX idx_order_mail_order (order_id),
    FOREIGN KEY (order_id) REFERENCES orders(id)
);

CREATE TABLE product_costs (
    product_id VARCHAR(191) PRIMARY KEY,
    unit_cost_mxn DECIMAL(19,2) NOT NULL CHECK (unit_cost_mxn >= 0)
);

CREATE TABLE order_costs (
    order_id BIGINT PRIMARY KEY,
    gateway_fee_mxn DECIMAL(19,2),
    conversion_cost_mxn DECIMAL(19,2) NOT NULL,
    shipping_cost_mxn DECIMAL(19,2) NOT NULL,
    merchandise_cost_mxn DECIMAL(19,2),
    FOREIGN KEY (order_id) REFERENCES orders(id)
);
