-- Website plan agreements, e-sign records, and AE commissions.
-- Additive only. Safe to re-run. D1 has no Postgres-style RLS, so every Worker
-- query that reads these tables also applies a per-user access check.
CREATE TABLE IF NOT EXISTS agreement_settings (
  key TEXT PRIMARY KEY,
  value TEXT,
  updated_at TEXT
);
INSERT OR IGNORE INTO agreement_settings (key, value, updated_at) VALUES
  ('full_commission_cents', '60000', strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  ('base_commission_cents', '30000', strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  ('premier_commission_cents', '100000', strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  ('sign_ttl_hours', '336', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'));

CREATE TABLE IF NOT EXISTS agreement_templates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  updated_by TEXT,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS agreement_deals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  public_id TEXT NOT NULL UNIQUE,
  contact_id INTEGER,
  customer_name TEXT NOT NULL,
  business_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_phone TEXT,
  social_handle TEXT,
  plan_key TEXT NOT NULL,
  setup_cents INTEGER NOT NULL,
  monthly_cents INTEGER NOT NULL,
  commission_cents INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'sent',
  rep_email TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  token_expires_at TEXT NOT NULL,
  sign_token_enc TEXT,
  rendered_html TEXT,
  rendered_sha256 TEXT,
  signer_name TEXT,
  signer_email TEXT,
  signed_at TEXT,
  signer_ip TEXT,
  signer_ua TEXT,
  consent_text TEXT,
  consent_at TEXT,
  signature_png TEXT,
  initials_json TEXT,
  initials_png TEXT,
  pdf_key TEXT,
  stripe_customer_id TEXT,
  stripe_checkout_session_id TEXT,
  stripe_subscription_id TEXT,
  stripe_invoice_id TEXT,
  void_reason TEXT,
  voided_at TEXT,
  voided_by TEXT,
  sent_at TEXT,
  viewed_at TEXT,
  paid_at TEXT,
  created_at TEXT,
  updated_at TEXT
);
CREATE INDEX IF NOT EXISTS agreement_deals_rep ON agreement_deals (rep_email, status, updated_at);
CREATE INDEX IF NOT EXISTS agreement_deals_status ON agreement_deals (status, updated_at);
CREATE INDEX IF NOT EXISTS agreement_deals_email ON agreement_deals (customer_email);
CREATE INDEX IF NOT EXISTS agreement_deals_session ON agreement_deals (stripe_checkout_session_id);
CREATE INDEX IF NOT EXISTS agreement_deals_sub ON agreement_deals (stripe_subscription_id);

CREATE TABLE IF NOT EXISTS agreement_countersigns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  deal_id INTEGER NOT NULL,
  role TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  token_expires_at TEXT NOT NULL,
  sign_token_enc TEXT,
  signer_name TEXT,
  signed_at TEXT,
  signer_ip TEXT,
  signer_ua TEXT,
  consent_text TEXT,
  consent_at TEXT,
  signature_png TEXT,
  initials_json TEXT,
  initials_png TEXT,
  created_at TEXT,
  UNIQUE(deal_id, role)
);
CREATE INDEX IF NOT EXISTS agreement_countersigns_deal ON agreement_countersigns (deal_id, role);

CREATE TABLE IF NOT EXISTS agreement_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  deal_id INTEGER NOT NULL REFERENCES agreement_deals(id),
  kind TEXT NOT NULL,
  detail TEXT,
  actor TEXT,
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS agreement_events_deal ON agreement_events (deal_id, at);

CREATE TABLE IF NOT EXISTS agreement_commissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  deal_id INTEGER NOT NULL UNIQUE REFERENCES agreement_deals(id),
  rep_email TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'owed',
  owed_at TEXT NOT NULL,
  paid_at TEXT,
  paid_note TEXT,
  paid_by TEXT,
  stripe_invoice_id TEXT,
  created_at TEXT
);
CREATE INDEX IF NOT EXISTS agreement_commissions_rep ON agreement_commissions (rep_email, status, owed_at);

CREATE TABLE IF NOT EXISTS agreement_files (
  key TEXT PRIMARY KEY,
  content_type TEXT NOT NULL,
  body BLOB NOT NULL,
  created_at TEXT
);

CREATE TABLE IF NOT EXISTS agreement_rate_limits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  bucket TEXT NOT NULL,
  ip TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS agreement_send_locks (
  lock_key TEXT PRIMARY KEY,
  deal_id INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS agreement_rate_limits_ip ON agreement_rate_limits (bucket, ip, at);

CREATE TABLE IF NOT EXISTS agreement_stripe_events (
  id TEXT PRIMARY KEY,
  type TEXT,
  at TEXT
);

CREATE TABLE IF NOT EXISTS agreement_doc_templates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  pdf_key TEXT NOT NULL,
  page_count INTEGER NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  active INTEGER NOT NULL DEFAULT 1,
  source TEXT NOT NULL DEFAULT 'upload',
  created_by TEXT,
  created_at TEXT,
  updated_at TEXT
);
CREATE INDEX IF NOT EXISTS agreement_doc_templates_kind ON agreement_doc_templates (kind, active, version);

CREATE TABLE IF NOT EXISTS agreement_template_fields (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  template_id INTEGER NOT NULL,
  page INTEGER NOT NULL,
  field_type TEXT NOT NULL,
  role TEXT NOT NULL,
  required INTEGER NOT NULL DEFAULT 1,
  merge_var TEXT,
  cover_text INTEGER NOT NULL DEFAULT 0,
  x REAL NOT NULL,
  y REAL NOT NULL,
  w REAL NOT NULL,
  h REAL NOT NULL,
  label TEXT,
  created_at TEXT
);
CREATE INDEX IF NOT EXISTS agreement_template_fields_tpl ON agreement_template_fields (template_id, page);

-- Apply once on an existing database. Skip a statement if that column already exists.
-- The Worker also adds these columns on the first agreements request.
ALTER TABLE agreement_deals ADD COLUMN doc_template_id INTEGER;
ALTER TABLE agreement_deals ADD COLUMN doc_snapshot_json TEXT;
ALTER TABLE agreement_deals ADD COLUMN field_values_json TEXT;

-- Stripe Connect payout accounts for sales reps. Apply once.
CREATE TABLE IF NOT EXISTS admin_users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  pass_hash TEXT,
  disabled INTEGER NOT NULL DEFAULT 0,
  created_at TEXT,
  updated_at TEXT
);
ALTER TABLE admin_users ADD COLUMN stripe_connect_account_id TEXT;
ALTER TABLE admin_users ADD COLUMN stripe_payout_status TEXT;
ALTER TABLE agreement_commissions ADD COLUMN stripe_transfer_id TEXT;

ALTER TABLE agreement_doc_templates ADD COLUMN require_approval INTEGER NOT NULL DEFAULT 0;
ALTER TABLE agreement_doc_templates ADD COLUMN roles_json TEXT;
ALTER TABLE agreement_template_fields ADD COLUMN access TEXT;
ALTER TABLE agreement_template_fields ADD COLUMN placeholder TEXT;
ALTER TABLE agreement_template_fields ADD COLUMN date_format TEXT;
ALTER TABLE agreement_template_fields ADD COLUMN autofill_signed INTEGER NOT NULL DEFAULT 1;
ALTER TABLE agreement_template_fields ADD COLUMN field_key TEXT;
ALTER TABLE agreement_deals ADD COLUMN approval_status TEXT;
ALTER TABLE agreement_deals ADD COLUMN approval_note TEXT;
ALTER TABLE agreement_deals ADD COLUMN email_subject TEXT;
ALTER TABLE agreement_deals ADD COLUMN email_message TEXT;
ALTER TABLE agreement_deals ADD COLUMN allow_download INTEGER NOT NULL DEFAULT 1;
ALTER TABLE agreement_deals ADD COLUMN email_pdf_on_complete INTEGER NOT NULL DEFAULT 1;
ALTER TABLE agreement_deals ADD COLUMN document_type TEXT;
ALTER TABLE agreement_deals ADD COLUMN counterparty_name TEXT;
ALTER TABLE agreement_deals ADD COLUMN agreement_date TEXT;
ALTER TABLE agreement_deals ADD COLUMN expiration_date TEXT;
ALTER TABLE agreement_deals ADD COLUMN variables_json TEXT;
