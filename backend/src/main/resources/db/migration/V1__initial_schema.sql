CREATE TABLE customers (
    email VARCHAR(255) PRIMARY KEY,
    name VARCHAR(255),
    created_at DATETIME(6)
);

CREATE TABLE admin_users (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(255) NOT NULL
);

CREATE TABLE country_rates (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    country_code VARCHAR(255) NOT NULL UNIQUE,
    country_name VARCHAR(255) NOT NULL,
    currency VARCHAR(255) NOT NULL,
    indirect_tax_percent DECIMAL(12,4) NOT NULL,
    tariff_percent DECIMAL(12,4) NOT NULL,
    franchise_usd DECIMAL(19,2) NOT NULL,
    payer_rule VARCHAR(255) NOT NULL,
    active BIT,
    last_verified_date DATE,
    shipping_mxn DECIMAL(19,2) NOT NULL DEFAULT 150.00
);

CREATE TABLE exchange_rates (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    currency VARCHAR(255) NOT NULL UNIQUE,
    rate DECIMAL(19,8) NOT NULL,
    margin DECIMAL(12,8) NOT NULL,
    updated_at DATETIME(6)
);

CREATE TABLE orders (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    order_number VARCHAR(255) NOT NULL UNIQUE,
    customer_email VARCHAR(255) NOT NULL,
    status VARCHAR(255) NOT NULL,
    destination_country VARCHAR(255) NOT NULL,
    displayed_currency VARCHAR(255),
    exchange_rate DECIMAL(19,8),
    exchange_rate_margin DECIMAL(12,8),
    subtotal DECIMAL(19,2) NOT NULL,
    shipping_cost DECIMAL(19,2) NOT NULL,
    estimated_tax DECIMAL(19,2) NOT NULL,
    total_amount DECIMAL(19,2) NOT NULL,
    idempotency_key VARCHAR(255) NOT NULL,
    created_at DATETIME(6),
    CONSTRAINT idx_idempotency UNIQUE (idempotency_key)
);

CREATE TABLE order_items (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    order_id BIGINT NOT NULL,
    sku VARCHAR(255) NOT NULL,
    product_name_copy VARCHAR(255) NOT NULL,
    unit_price_copy DECIMAL(19,2) NOT NULL,
    quantity INT NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id)
);

CREATE TABLE payments (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    order_id BIGINT NOT NULL UNIQUE,
    gateway VARCHAR(255) NOT NULL,
    gateway_payment_id VARCHAR(255) NOT NULL,
    status VARCHAR(255) NOT NULL,
    amount DECIMAL(19,2) NOT NULL,
    currency VARCHAR(255) NOT NULL,
    estimated_fee DECIMAL(19,2),
    created_at DATETIME(6),
    CONSTRAINT idx_gateway_payment_id UNIQUE (gateway_payment_id),
    FOREIGN KEY (order_id) REFERENCES orders(id)
);

CREATE TABLE shipments (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    order_id BIGINT NOT NULL UNIQUE,
    carrier VARCHAR(255),
    tracking_number VARCHAR(255),
    status VARCHAR(255),
    events_json TEXT,
    updated_at DATETIME(6),
    FOREIGN KEY (order_id) REFERENCES orders(id)
);

CREATE TABLE stock_reservations (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    sku VARCHAR(255) NOT NULL,
    order_id BIGINT NOT NULL,
    quantity INT NOT NULL,
    expires_at DATETIME(6) NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id)
);

CREATE TABLE inventory (
    sku VARCHAR(191) PRIMARY KEY,
    product_id VARCHAR(191) NOT NULL,
    size VARCHAR(64) NOT NULL,
    color VARCHAR(128) NOT NULL,
    stock INT NOT NULL CHECK (stock >= 0),
    UNIQUE (product_id, size, color)
);
