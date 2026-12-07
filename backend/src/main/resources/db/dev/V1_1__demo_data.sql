INSERT INTO country_rates
    (country_code, country_name, currency, indirect_tax_percent, tariff_percent, franchise_usd, payer_rule, active, shipping_mxn)
VALUES
    ('MX', 'México', 'MXN', 0, 0, 0, 'DAP', 1, 150),
    ('CO', 'Colombia', 'COP', 19, 0, 0, 'DAP', 1, 280),
    ('CL', 'Chile', 'CLP', 15, 0, 0, 'DAP', 1, 310),
    ('PE', 'Perú', 'PEN', 18, 0, 0, 'DAP', 1, 290),
    ('AR', 'Argentina', 'ARS', 21, 0, 0, 'DAP', 1, 340);

INSERT INTO exchange_rates (currency, rate, margin) VALUES
    ('MXN', 1, 0), ('COP', 208.5, 0.035), ('CLP', 45.6, 0.035),
    ('PEN', 0.195, 0.035), ('ARS', 54, 0.04);

INSERT INTO inventory (sku, product_id, size, color, stock) VALUES
    ('DEMO-NEBLINA-M-ARENA', 'playera-boxy-neblina', 'M', 'Arena Mineral', 6),
    ('DEMO-NEBLINA-S-ARENA', 'playera-boxy-neblina', 'S', 'Arena Mineral', 0);
