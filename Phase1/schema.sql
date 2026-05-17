-- ============================================================
-- Database Schema — SME Tax Calculator System
-- Phase 1: Foundation
-- PostgreSQL 16
-- ============================================================

-- ─── Extensions ───────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "pgcrypto";   -- gen_random_uuid()

-- ─── ENUM types ───────────────────────────────────────────
CREATE TYPE business_type AS ENUM (
  'sole_proprietor',   -- บุคคลธรรมดา
  'partnership',       -- ห้างหุ้นส่วน
  'company_limited'    -- บริษัทจำกัด
);

CREATE TYPE user_role AS ENUM ('owner', 'accountant', 'viewer');

CREATE TYPE tax_status AS ENUM ('pending', 'filed', 'paid', 'overdue');

CREATE TYPE income_category AS ENUM (
  'product_sales',     -- รายได้จากการขายสินค้า
  'service_income',    -- รายได้จากบริการ
  'other_income'       -- รายได้อื่นๆ
);

CREATE TYPE expense_category AS ENUM (
  'cost_of_goods',     -- ต้นทุนสินค้า
  'salary',            -- เงินเดือนและค่าแรง
  'rent',              -- ค่าเช่า
  'utilities',         -- ค่าสาธารณูปโภค
  'marketing',         -- ค่าโฆษณาและการตลาด
  'professional_fee',  -- ค่าวิชาชีพ
  'depreciation',      -- ค่าเสื่อมราคา
  'entertainment',     -- ค่าบันเทิง (หักได้ 50%)
  'other_expense'      -- ค่าใช้จ่ายอื่นๆ
);

-- ─── businesses ───────────────────────────────────────────
CREATE TABLE businesses (
  id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name                VARCHAR(255) NOT NULL,
  tax_id              VARCHAR(13)  NOT NULL UNIQUE,   -- เลขประจำตัวผู้เสียภาษี 13 หลัก
  juristic_id         VARCHAR(13)  UNIQUE,            -- เลขทะเบียนนิติบุคคล
  business_type       business_type NOT NULL DEFAULT 'company_limited',
  accounting_period   SMALLINT    NOT NULL DEFAULT 12, -- รอบบัญชี (เดือน)
  fiscal_year_end     SMALLINT    NOT NULL DEFAULT 12, -- เดือนสิ้นปีบัญชี (1-12)
  vat_registered      BOOLEAN     NOT NULL DEFAULT FALSE,
  vat_registration_no VARCHAR(13),
  address             TEXT,
  phone               VARCHAR(20),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── users ────────────────────────────────────────────────
CREATE TABLE users (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id     UUID        NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  email           VARCHAR(255) NOT NULL UNIQUE,
  password_hash   VARCHAR(255) NOT NULL,              -- bcrypt (salt rounds ≥ 12)
  role            user_role   NOT NULL DEFAULT 'accountant',
  is_active       BOOLEAN     NOT NULL DEFAULT TRUE,
  last_login_at   TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_business_id ON users(business_id);
CREATE INDEX idx_users_email       ON users(email);

-- ─── refresh_tokens ───────────────────────────────────────
CREATE TABLE refresh_tokens (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  VARCHAR(255) NOT NULL UNIQUE,           -- SHA-256 of the token
  expires_at  TIMESTAMPTZ NOT NULL,
  revoked_at  TIMESTAMPTZ,                            -- NULL = still valid
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_refresh_tokens_user_id ON refresh_tokens(user_id);

-- ─── employees ────────────────────────────────────────────
CREATE TABLE employees (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id     UUID        NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name            VARCHAR(255) NOT NULL,
  national_id     VARCHAR(13),                         -- เลขบัตรประชาชน (encrypted at app level)
  tax_id          VARCHAR(13),
  monthly_salary  NUMERIC(15,2) NOT NULL DEFAULT 0,
  deductions_json JSONB       NOT NULL DEFAULT '{}',  -- ค่าลดหย่อนส่วนตัว
  is_active       BOOLEAN     NOT NULL DEFAULT TRUE,
  hired_date      DATE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_employees_business_id ON employees(business_id);

-- ─── incomes ──────────────────────────────────────────────
CREATE TABLE incomes (
  id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id     UUID            NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  date            DATE            NOT NULL,
  description     VARCHAR(500)    NOT NULL,
  amount          NUMERIC(15,2)   NOT NULL CHECK (amount >= 0),   -- ราคาก่อน VAT
  vat_amount      NUMERIC(15,2)   NOT NULL DEFAULT 0 CHECK (vat_amount >= 0),
  total_amount    NUMERIC(15,2)   GENERATED ALWAYS AS (amount + vat_amount) STORED,
  category        income_category NOT NULL DEFAULT 'product_sales',
  document_no     VARCHAR(100),                                    -- เลขที่เอกสาร
  customer_name   VARCHAR(255),
  customer_tax_id VARCHAR(13),
  notes           TEXT,
  created_by      UUID            REFERENCES users(id),
  created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_incomes_business_id ON incomes(business_id);
CREATE INDEX idx_incomes_date        ON incomes(date);
CREATE INDEX idx_incomes_biz_date    ON incomes(business_id, date);

-- ─── expenses ─────────────────────────────────────────────
CREATE TABLE expenses (
  id                  UUID             PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id         UUID             NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  date                DATE             NOT NULL,
  description         VARCHAR(500)     NOT NULL,
  amount              NUMERIC(15,2)    NOT NULL CHECK (amount >= 0),  -- ราคาก่อน VAT
  vat_amount          NUMERIC(15,2)    NOT NULL DEFAULT 0 CHECK (vat_amount >= 0),
  total_amount        NUMERIC(15,2)    GENERATED ALWAYS AS (amount + vat_amount) STORED,
  category            expense_category NOT NULL DEFAULT 'other_expense',
  is_deductible       BOOLEAN          NOT NULL DEFAULT TRUE,   -- หักภาษีนิติบุคคลได้
  is_vat_deductible   BOOLEAN          NOT NULL DEFAULT TRUE,   -- ภาษีซื้อหักได้
  deductible_percent  SMALLINT         NOT NULL DEFAULT 100 CHECK (deductible_percent BETWEEN 0 AND 100),
  document_no         VARCHAR(100),
  vendor_name         VARCHAR(255),
  vendor_tax_id       VARCHAR(13),
  notes               TEXT,
  created_by          UUID             REFERENCES users(id),
  created_at          TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ      NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_expenses_business_id ON expenses(business_id);
CREATE INDEX idx_expenses_date        ON expenses(date);
CREATE INDEX idx_expenses_biz_date    ON expenses(business_id, date);

-- ─── monthly_tax_records ──────────────────────────────────
CREATE TABLE monthly_tax_records (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id     UUID        NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  year            SMALLINT    NOT NULL,
  month           SMALLINT    NOT NULL CHECK (month BETWEEN 1 AND 12),
  tax_type        VARCHAR(50) NOT NULL,   -- 'VAT', 'WHT_PND1', 'WHT_PND3', 'WHT_PND53', 'SOCIAL_SECURITY'
  amount_due      NUMERIC(15,2) NOT NULL DEFAULT 0,
  amount_paid     NUMERIC(15,2) NOT NULL DEFAULT 0,
  filed_date      DATE,
  due_date        DATE        NOT NULL,
  status          tax_status  NOT NULL DEFAULT 'pending',
  form_reference  VARCHAR(50),            -- เลขที่แบบ
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, year, month, tax_type)
);

CREATE INDEX idx_mtr_business_id    ON monthly_tax_records(business_id);
CREATE INDEX idx_mtr_biz_year_month ON monthly_tax_records(business_id, year, month);
CREATE INDEX idx_mtr_status         ON monthly_tax_records(status);

-- ─── personal_deductions ──────────────────────────────────
CREATE TABLE personal_deductions (
  id              UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id     UUID         NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  year            SMALLINT     NOT NULL,
  deduction_type  VARCHAR(100) NOT NULL,   -- 'personal', 'spouse', 'child', 'life_insurance', ...
  amount          NUMERIC(15,2) NOT NULL CHECK (amount >= 0),
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, year, deduction_type)
);

CREATE INDEX idx_pd_business_year ON personal_deductions(business_id, year);

-- ─── Auto-update updated_at trigger ───────────────────────
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_businesses_updated_at   BEFORE UPDATE ON businesses            FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_users_updated_at        BEFORE UPDATE ON users                 FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_employees_updated_at    BEFORE UPDATE ON employees              FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_incomes_updated_at      BEFORE UPDATE ON incomes                FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_expenses_updated_at     BEFORE UPDATE ON expenses               FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_mtr_updated_at          BEFORE UPDATE ON monthly_tax_records    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ─── Helpful views ────────────────────────────────────────
CREATE VIEW v_monthly_income_summary AS
  SELECT
    business_id,
    EXTRACT(YEAR  FROM date)::SMALLINT AS year,
    EXTRACT(MONTH FROM date)::SMALLINT AS month,
    SUM(amount)     AS total_base_amount,
    SUM(vat_amount) AS total_vat,
    COUNT(*)        AS transaction_count
  FROM incomes
  GROUP BY business_id, year, month;

CREATE VIEW v_monthly_expense_summary AS
  SELECT
    business_id,
    EXTRACT(YEAR  FROM date)::SMALLINT AS year,
    EXTRACT(MONTH FROM date)::SMALLINT AS month,
    SUM(amount)                                             AS total_base_amount,
    SUM(vat_amount)   FILTER (WHERE is_vat_deductible)     AS deductible_vat,
    SUM(amount * deductible_percent / 100.0)                AS deductible_amount,
    COUNT(*)                                                AS transaction_count
  FROM expenses
  GROUP BY business_id, year, month;
