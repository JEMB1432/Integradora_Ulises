ALTER TABLE payment_reconciliation
    DROP PRIMARY KEY,
    ADD PRIMARY KEY (gateway, gateway_payment_id, reason),
    ADD COLUMN status VARCHAR(16) NOT NULL DEFAULT 'OPEN',
    ADD COLUMN assigned_to VARCHAR(254),
    ADD COLUMN resolved_at DATETIME(6),
    ADD COLUMN resolution VARCHAR(500),
    ADD COLUMN refund_reference VARCHAR(191),
    ADD INDEX reconciliation_open (order_id, status),
    ADD INDEX reconciliation_queue (status, recorded_at);
