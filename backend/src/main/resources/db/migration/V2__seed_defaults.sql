-- Default Business Settings and Rose Product Varieties (No Fake Transactions)

INSERT INTO business_settings (
    business_name,
    owner_name,
    business_address,
    contact_number,
    contact_email,
    invoice_prefix,
    currency_code,
    currency_symbol,
    default_unit
) VALUES (
    'PRASHANT ROSE SUPPLIERS',
    'Prashant Udagire',
    'Rose Farm & Wholesale Supply Yard, Maharashtra, India',
    '+91 90677 58245',
    '',
    'PRS',
    'INR',
    '₹',
    'BUNDLES'
);

INSERT INTO products (name, default_unit, default_rate, active) VALUES
('Red Rose (Dutch)', 'BUNDLES', 120.00, TRUE),
('Pink Rose', 'BUNDLES', 100.00, TRUE),
('Yellow Rose', 'BUNDLES', 110.00, TRUE),
('White Rose', 'BUNDLES', 110.00, TRUE),
('Loose Rose Flowers', 'FLOWERS', 6.00, TRUE);
