-- Prashant Rose Suppliers - PostgreSQL Initial Schema

CREATE TABLE owner_users (
    id BIGSERIAL PRIMARY KEY,
    owner_name VARCHAR(120) NOT NULL,
    mobile_number VARCHAR(20) NOT NULL UNIQUE,
    failed_otp_attempts INT NOT NULL DEFAULT 0,
    locked_until TIMESTAMP WITH TIME ZONE NULL,
    last_login_at TIMESTAMP WITH TIME ZONE NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE otp_verification_logs (
    id BIGSERIAL PRIMARY KEY,
    mobile_number VARCHAR(20) NOT NULL,
    otp_hash VARCHAR(255) NULL,
    request_status VARCHAR(40) NOT NULL,
    provider VARCHAR(30) NULL,
    expires_at TIMESTAMP WITH TIME ZONE NULL,
    used BOOLEAN NOT NULL DEFAULT FALSE,
    attempt_count INT NOT NULL DEFAULT 0,
    verified_at TIMESTAMP WITH TIME ZONE NULL,
    ip_address VARCHAR(64) NULL,
    user_agent VARCHAR(255) NULL,
    failure_reason VARCHAR(255) NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_otp_logs_mobile_created ON otp_verification_logs (mobile_number, created_at DESC);

CREATE TABLE revoked_tokens (
    jti VARCHAR(100) PRIMARY KEY,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    revoked_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE business_settings (
    id BIGSERIAL PRIMARY KEY,
    business_name VARCHAR(150) NOT NULL,
    owner_name VARCHAR(120) NOT NULL,
    business_address TEXT NULL,
    contact_number VARCHAR(40) NULL,
    contact_email VARCHAR(120) NULL,
    invoice_prefix VARCHAR(20) NOT NULL DEFAULT 'PRS',
    currency_code VARCHAR(10) NOT NULL DEFAULT 'INR',
    currency_symbol VARCHAR(10) NOT NULL DEFAULT '₹',
    default_unit VARCHAR(20) NOT NULL DEFAULT 'BUNDLES',
    logo_data_url TEXT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE shops (
    id BIGSERIAL PRIMARY KEY,
    shop_name VARCHAR(150) NOT NULL,
    owner_name VARCHAR(120) NOT NULL,
    mobile_number VARCHAR(20) NOT NULL,
    address TEXT NULL,
    registration_date DATE NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    notes TEXT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_shops_status ON shops (status);
CREATE INDEX idx_shops_name ON shops (shop_name);

CREATE TABLE products (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(120) NOT NULL UNIQUE,
    default_unit VARCHAR(20) NOT NULL DEFAULT 'BUNDLES',
    default_rate NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE shop_product_rates (
    id BIGSERIAL PRIMARY KEY,
    shop_id BIGINT NOT NULL REFERENCES shops(id),
    product_id BIGINT NOT NULL REFERENCES products(id),
    unit VARCHAR(20) NOT NULL,
    custom_rate NUMERIC(12, 2) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_shop_product_unit UNIQUE (shop_id, product_id, unit)
);

CREATE TABLE sales (
    id BIGSERIAL PRIMARY KEY,
    transaction_id VARCHAR(50) NOT NULL UNIQUE,
    idempotency_key VARCHAR(100) NULL UNIQUE,
    shop_id BIGINT NOT NULL REFERENCES shops(id),
    sale_date DATE NOT NULL,
    sale_time TIME NOT NULL,
    subtotal NUMERIC(14, 2) NOT NULL,
    discount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    final_amount NUMERIC(14, 2) NOT NULL,
    payment_received NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    payment_method VARCHAR(30) NULL,
    remaining_balance NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    notes TEXT NULL,
    deleted BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_sales_date ON sales (sale_date DESC);
CREATE INDEX idx_sales_shop ON sales (shop_id);

CREATE TABLE sale_items (
    id BIGSERIAL PRIMARY KEY,
    sale_id BIGINT NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
    product_id BIGINT NULL REFERENCES products(id),
    product_name VARCHAR(120) NOT NULL,
    quantity NUMERIC(12, 2) NOT NULL,
    unit VARCHAR(20) NOT NULL,
    rate_per_unit NUMERIC(12, 2) NOT NULL,
    line_amount NUMERIC(14, 2) NOT NULL
);
CREATE INDEX idx_sale_items_sale ON sale_items (sale_id);

CREATE TABLE invoices (
    id BIGSERIAL PRIMARY KEY,
    invoice_number VARCHAR(50) NOT NULL UNIQUE,
    sale_id BIGINT NOT NULL UNIQUE REFERENCES sales(id),
    shop_id BIGINT NOT NULL REFERENCES shops(id),
    invoice_date DATE NOT NULL,
    invoice_time TIME NOT NULL,
    subtotal NUMERIC(14, 2) NOT NULL,
    discount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    grand_total NUMERIC(14, 2) NOT NULL,
    amount_paid NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    previous_outstanding NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    remaining_balance NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    closing_outstanding NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    payment_status VARCHAR(20) NOT NULL,
    deleted BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_invoices_date ON invoices (invoice_date DESC);
CREATE INDEX idx_invoices_shop ON invoices (shop_id);

CREATE TABLE payments (
    id BIGSERIAL PRIMARY KEY,
    payment_reference VARCHAR(50) NOT NULL UNIQUE,
    shop_id BIGINT NOT NULL REFERENCES shops(id),
    sale_id BIGINT NULL REFERENCES sales(id),
    invoice_id BIGINT NULL REFERENCES invoices(id),
    payment_date DATE NOT NULL,
    payment_time TIME NOT NULL,
    amount NUMERIC(14, 2) NOT NULL,
    payment_method VARCHAR(30) NOT NULL,
    notes TEXT NULL,
    deleted BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_payments_shop ON payments (shop_id);
CREATE INDEX idx_payments_date ON payments (payment_date DESC);

CREATE TABLE shop_ledger (
    id BIGSERIAL PRIMARY KEY,
    shop_id BIGINT NOT NULL REFERENCES shops(id),
    entry_date DATE NOT NULL,
    entry_time TIME NOT NULL,
    entry_type VARCHAR(30) NOT NULL,
    reference_id BIGINT NULL,
    reference_number VARCHAR(60) NULL,
    description VARCHAR(255) NOT NULL,
    debit_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    credit_amount NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    running_balance NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_ledger_shop_date ON shop_ledger (shop_id, entry_date, entry_time, id);

CREATE TABLE medicines (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    category VARCHAR(40) NOT NULL,
    unit VARCHAR(30) NOT NULL,
    current_stock NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    notes TEXT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE medicine_purchases (
    id BIGSERIAL PRIMARY KEY,
    medicine_id BIGINT NOT NULL REFERENCES medicines(id),
    purchase_date DATE NOT NULL,
    quantity NUMERIC(12, 2) NOT NULL,
    unit VARCHAR(30) NOT NULL,
    rate NUMERIC(12, 2) NOT NULL,
    total_amount NUMERIC(14, 2) NOT NULL,
    supplier_name VARCHAR(150) NULL,
    payment_method VARCHAR(30) NOT NULL DEFAULT 'CASH',
    notes TEXT NULL,
    deleted BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_med_purchases_date ON medicine_purchases (purchase_date DESC);

CREATE TABLE medicine_usage (
    id BIGSERIAL PRIMARY KEY,
    medicine_id BIGINT NOT NULL REFERENCES medicines(id),
    usage_date DATE NOT NULL,
    used_quantity NUMERIC(12, 2) NOT NULL,
    unit VARCHAR(30) NOT NULL,
    notes TEXT NULL,
    deleted BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_med_usage_date ON medicine_usage (usage_date DESC);

CREATE TABLE expenses (
    id BIGSERIAL PRIMARY KEY,
    expense_date DATE NOT NULL,
    category VARCHAR(40) NOT NULL,
    description VARCHAR(255) NOT NULL,
    amount NUMERIC(14, 2) NOT NULL,
    payment_method VARCHAR(30) NOT NULL,
    notes TEXT NULL,
    deleted BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_expenses_date ON expenses (expense_date DESC);
CREATE INDEX idx_expenses_category ON expenses (category);

CREATE TABLE audit_logs (
    id BIGSERIAL PRIMARY KEY,
    action VARCHAR(60) NOT NULL,
    entity_type VARCHAR(60) NOT NULL,
    entity_id VARCHAR(60) NULL,
    summary TEXT NOT NULL,
    ip_address VARCHAR(64) NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_audit_created ON audit_logs (created_at DESC);
