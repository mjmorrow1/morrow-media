-- Local preview schema recovered from live D1. Not a production migration.
CREATE TABLE IF NOT EXISTS activities ( id INTEGER PRIMARY KEY AUTOINCREMENT, subject_type TEXT, subject_id INTEGER, contact_id INTEGER, company_id INTEGER, opportunity_id INTEGER, client_project_id INTEGER, kind TEXT NOT NULL, body TEXT, actor_email TEXT, at TEXT, created_at TEXT );
CREATE TABLE IF NOT EXISTS admin_login_fails (id INTEGER PRIMARY KEY AUTOINCREMENT, ip TEXT, at INTEGER);
CREATE TABLE IF NOT EXISTS admin_permissions (
  key TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS admin_tokens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  purpose TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL,
  used_at INTEGER,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS admin_user_permissions (
  email TEXT NOT NULL,
  perm TEXT NOT NULL,
  PRIMARY KEY (email, perm)
);
CREATE TABLE IF NOT EXISTS admin_users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  pass_hash TEXT,
  disabled INTEGER NOT NULL DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT
, name TEXT, role TEXT, title TEXT);
CREATE TABLE IF NOT EXISTS ai_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  patches_json TEXT,
  created_at TEXT
);
CREATE TABLE IF NOT EXISTS ai_proposals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  status TEXT NOT NULL DEFAULT 'pending',
  summary TEXT,
  patches_json TEXT NOT NULL,
  message_id INTEGER,
  applied_at TEXT,
  created_at TEXT
);
CREATE TABLE IF NOT EXISTS ai_settings (
  key TEXT PRIMARY KEY,
  value TEXT
);
CREATE TABLE IF NOT EXISTS audit_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, actor_email TEXT, action TEXT NOT NULL, entity_type TEXT, entity_id TEXT, before_json TEXT, after_json TEXT, ip TEXT, created_at TEXT);
CREATE TABLE IF NOT EXISTS brands (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  "company" TEXT,
  "contact_name" TEXT,
  "email" TEXT,
  "phone" TEXT,
  "website" TEXT,
  "industry" TEXT,
  "location" TEXT,
  "interests" TEXT,
  "goals" TEXT,
  "budget" TEXT,
  "timeline" TEXT,
  "status" TEXT,
  source TEXT,
  created_at TEXT DEFAULT (datetime('now'))
, referral_source TEXT, referral_other TEXT, industry_other TEXT, referrer TEXT);
CREATE TABLE IF NOT EXISTS campaigns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  "name" TEXT,
  "client" TEXT,
  "creators" TEXT,
  "budget" TEXT,
  "deliverables" TEXT,
  "start_date" TEXT,
  "end_date" TEXT,
  "type" TEXT,
  "status" TEXT,
  "results" TEXT,
  source TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS client_projects ( id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, category TEXT, status TEXT NOT NULL DEFAULT 'planned', company_id INTEGER, primary_contact_id INTEGER, opportunity_id INTEGER, owner_email TEXT, start_date TEXT, end_date TEXT, budget_cents INTEGER, revenue_cents INTEGER, expense_cents INTEGER, notes TEXT, created_at TEXT, updated_at TEXT );
CREATE TABLE IF NOT EXISTS companies (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, website TEXT, industry TEXT, address TEXT, notes TEXT, owner_email TEXT, created_at TEXT, updated_at TEXT);
CREATE TABLE IF NOT EXISTS contact_activities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contact_id INTEGER NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'note',
  body TEXT, at TEXT, created_at TEXT
);
CREATE TABLE IF NOT EXISTS contact_emails (id INTEGER PRIMARY KEY AUTOINCREMENT, contact_id INTEGER NOT NULL, email TEXT NOT NULL, kind TEXT, is_primary INTEGER NOT NULL DEFAULT 0, created_at TEXT);
CREATE TABLE IF NOT EXISTS contact_phones (id INTEGER PRIMARY KEY AUTOINCREMENT, contact_id INTEGER NOT NULL, phone TEXT NOT NULL, digits TEXT, kind TEXT, is_primary INTEGER NOT NULL DEFAULT 0, created_at TEXT);
CREATE TABLE IF NOT EXISTS contacts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  company TEXT, email TEXT, phone TEXT, social TEXT,
  type TEXT DEFAULT 'other', stage TEXT DEFAULT 'lead', tags TEXT, source TEXT, notes TEXT,
  src_table TEXT, src_id INTEGER,
  created_at TEXT, updated_at TEXT
, title TEXT, website TEXT, address TEXT, first_name TEXT, last_name TEXT, company_id INTEGER, owner_email TEXT, category TEXT, referral TEXT, last_interaction_at TEXT);
CREATE TABLE IF NOT EXISTS creators (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  "name" TEXT,
  "email" TEXT,
  "phone" TEXT,
  "location" TEXT,
  "platform" TEXT,
  "instagram" TEXT,
  "tiktok" TEXT,
  "youtube" TEXT,
  "followers" TEXT,
  "avg_views" TEXT,
  "engagement" TEXT,
  "niche" TEXT,
  "audience" TEXT,
  "portfolio" TEXT,
  "rates" TEXT,
  "availability" TEXT,
  "travel" TEXT,
  "notes" TEXT,
  "status" TEXT,
  source TEXT,
  created_at TEXT DEFAULT (datetime('now'))
, referral_source TEXT, referral_other TEXT, referrer TEXT);
CREATE TABLE IF NOT EXISTS crm_ai_suggestions ( id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, subject_type TEXT, subject_id INTEGER, title TEXT, body TEXT, payload_json TEXT, status TEXT NOT NULL DEFAULT 'pending', actor_email TEXT, created_at TEXT, decided_at TEXT );
CREATE TABLE IF NOT EXISTS crm_attachments ( id INTEGER PRIMARY KEY AUTOINCREMENT, subject_type TEXT, subject_id INTEGER, contact_id INTEGER, filename TEXT, mime TEXT, bytes INTEGER, sha256 TEXT, r2_key TEXT, uploader_email TEXT, created_at TEXT );
CREATE TABLE IF NOT EXISTS crm_import_batches ( id INTEGER PRIMARY KEY AUTOINCREMENT, actor_email TEXT, filename TEXT, mapping_json TEXT, rows_json TEXT, status TEXT NOT NULL DEFAULT 'uploaded', created_at TEXT, applied_at TEXT );
CREATE TABLE IF NOT EXISTS crm_lead_companies ( id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, domain TEXT, website TEXT, website_source TEXT, phone TEXT, address TEXT, city TEXT, state TEXT, postal TEXT, lat REAL, lon REAL, category TEXT, industry TEXT, size_est TEXT, description TEXT, keywords TEXT, technologies TEXT, socials_json TEXT, signals_json TEXT, source TEXT, source_ref TEXT, crawl_status TEXT NOT NULL DEFAULT 'pending', crawl_note TEXT, crawled_at TEXT, pages_json TEXT, mx_ok INTEGER, mx_hosts TEXT, mail_provider TEXT, catch_all INTEGER, email_pattern TEXT, score INTEGER, score_json TEXT, ai_fit INTEGER, ai_json TEXT, enriched_at TEXT, crm_company_id INTEGER, job_id INTEGER, created_at TEXT, updated_at TEXT );
CREATE TABLE IF NOT EXISTS crm_lead_job_items ( id INTEGER PRIMARY KEY AUTOINCREMENT, job_id INTEGER NOT NULL, company_id INTEGER, status TEXT NOT NULL DEFAULT 'pending', note TEXT, started_at TEXT, finished_at TEXT );
CREATE TABLE IF NOT EXISTS crm_lead_jobs ( id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL DEFAULT 'discovery', query_json TEXT, status TEXT NOT NULL DEFAULT 'queued', total INTEGER DEFAULT 0, processed INTEGER DEFAULT 0, found_companies INTEGER DEFAULT 0, found_people INTEGER DEFAULT 0, found_emails INTEGER DEFAULT 0, error TEXT, actor_email TEXT, created_at TEXT, started_at TEXT, finished_at TEXT, updated_at TEXT );
CREATE TABLE IF NOT EXISTS crm_lead_list_items ( id INTEGER PRIMARY KEY AUTOINCREMENT, list_id INTEGER NOT NULL, item_id INTEGER NOT NULL, added_at TEXT, UNIQUE(list_id, item_id) );
CREATE TABLE IF NOT EXISTS crm_lead_lists ( id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'people', owner_email TEXT, created_at TEXT, updated_at TEXT );
CREATE TABLE IF NOT EXISTS crm_lead_people ( id INTEGER PRIMARY KEY AUTOINCREMENT, company_id INTEGER, full_name TEXT, first_name TEXT, last_name TEXT, title TEXT, seniority TEXT, department TEXT, email TEXT, email_status TEXT NOT NULL DEFAULT 'unavailable', email_source TEXT, email_checks TEXT, is_role INTEGER NOT NULL DEFAULT 0, phone TEXT, source_url TEXT, revealed INTEGER NOT NULL DEFAULT 0, revealed_at TEXT, revealed_by TEXT, score INTEGER, crm_contact_id INTEGER, created_at TEXT, updated_at TEXT );
CREATE TABLE IF NOT EXISTS crm_lead_reveals ( id INTEGER PRIMARY KEY AUTOINCREMENT, person_id INTEGER, actor_email TEXT, at TEXT );
CREATE TABLE IF NOT EXISTS crm_lead_saved_searches ( id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'people', query TEXT, owner_email TEXT, created_at TEXT, last_run_at TEXT );
CREATE TABLE IF NOT EXISTS crm_role_permissions (role TEXT NOT NULL, perm TEXT NOT NULL, PRIMARY KEY (role, perm));
CREATE TABLE IF NOT EXISTS crm_roles (key TEXT PRIMARY KEY, label TEXT NOT NULL, sort INTEGER NOT NULL DEFAULT 0, created_at TEXT, updated_at TEXT);
CREATE TABLE IF NOT EXISTS crm_saved_views (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, owner_email TEXT, area TEXT NOT NULL, query TEXT, created_at TEXT);
CREATE TABLE IF NOT EXISTS crm_scout_findings ( id INTEGER PRIMARY KEY AUTOINCREMENT, run_id INTEGER, contact_id INTEGER NOT NULL, owner_email TEXT, opp_type TEXT, title TEXT, rationale TEXT, next_steps_json TEXT, email_subject TEXT, email_body TEXT, confidence TEXT, priority INTEGER, fingerprint TEXT, status TEXT NOT NULL DEFAULT 'open', snooze_until TEXT, accepted_task_id INTEGER, accepted_opportunity_id INTEGER, actor_email TEXT, decided_at TEXT, created_at TEXT, updated_at TEXT, changed_from TEXT );
CREATE TABLE IF NOT EXISTS crm_scout_runs ( id INTEGER PRIMARY KEY AUTOINCREMENT, trigger TEXT, actor_email TEXT, status TEXT NOT NULL DEFAULT 'running', started_at TEXT, finished_at TEXT, contacts_total INTEGER, contacts_scanned INTEGER, contacts_skipped INTEGER, findings_new INTEGER, findings_updated INTEGER, error TEXT );
CREATE TABLE IF NOT EXISTS crm_seq_enrollments ( id INTEGER PRIMARY KEY AUTOINCREMENT, sequence_id INTEGER NOT NULL, person_id INTEGER NOT NULL, email TEXT, status TEXT NOT NULL DEFAULT 'active', current_step INTEGER NOT NULL DEFAULT 1, next_run_at TEXT, variants_json TEXT, token TEXT, enrolled_by TEXT, enrolled_at TEXT, finished_at TEXT, updated_at TEXT, UNIQUE(sequence_id, person_id) );
CREATE TABLE IF NOT EXISTS crm_seq_events ( id INTEGER PRIMARY KEY AUTOINCREMENT, enrollment_id INTEGER, sequence_id INTEGER, step_id INTEGER, kind TEXT NOT NULL, variant TEXT, detail TEXT, at TEXT );
CREATE TABLE IF NOT EXISTS crm_seq_sequences ( id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'draft', from_name TEXT, from_email TEXT, reply_to TEXT, days TEXT, start_hour INTEGER, end_hour INTEGER, daily_cap INTEGER, stop_on_reply INTEGER NOT NULL DEFAULT 1, track_opens INTEGER NOT NULL DEFAULT 0, owner_email TEXT, created_at TEXT, updated_at TEXT );
CREATE TABLE IF NOT EXISTS crm_seq_steps ( id INTEGER PRIMARY KEY AUTOINCREMENT, sequence_id INTEGER NOT NULL, position INTEGER NOT NULL, kind TEXT NOT NULL DEFAULT 'auto_email', delay_days INTEGER NOT NULL DEFAULT 0, subject_a TEXT, body_a TEXT, subject_b TEXT, body_b TEXT, ab_enabled INTEGER NOT NULL DEFAULT 0, task_note TEXT, created_at TEXT, updated_at TEXT );
CREATE TABLE IF NOT EXISTS crm_seq_suppression ( email TEXT PRIMARY KEY, reason TEXT, source TEXT, created_at TEXT );
CREATE TABLE IF NOT EXISTS crm_totp ( email TEXT PRIMARY KEY, secret TEXT, pending_secret TEXT, enabled_at TEXT, backup_hashes TEXT, updated_at TEXT );
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  "event_name" TEXT,
  "organizer" TEXT,
  "email" TEXT,
  "phone" TEXT,
  "event_type" TEXT,
  "location" TEXT,
  "event_date" TEXT,
  "audience" TEXT,
  "attendance" TEXT,
  "needs" TEXT,
  "sponsor_needs" TEXT,
  "status" TEXT,
  source TEXT,
  created_at TEXT DEFAULT (datetime('now'))
, referral_source TEXT, referral_other TEXT, referrer TEXT);
CREATE TABLE IF NOT EXISTS followups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contact_id INTEGER REFERENCES contacts(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  due_at TEXT NOT NULL,
  duration_min INTEGER DEFAULT 30,
  type TEXT DEFAULT 'call',
  notes TEXT,
  status TEXT DEFAULT 'open',
  location TEXT,
  seq INTEGER DEFAULT 0,
  completed_at TEXT, created_at TEXT, updated_at TEXT
, gcal_event_id TEXT);
CREATE TABLE IF NOT EXISTS form_alert_log (id INTEGER PRIMARY KEY AUTOINCREMENT, form_type TEXT, row_id INTEGER, ok INTEGER, detail TEXT, created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS invoice_counters (
  key TEXT PRIMARY KEY,
  next INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS invoice_line_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_id INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  quantity REAL NOT NULL DEFAULT 1,
  rate REAL NOT NULL DEFAULT 0,
  sort INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS invoice_payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_id INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  amount REAL NOT NULL,
  method TEXT,
  paid_at TEXT,
  note TEXT,
  stripe_event_id TEXT,
  created_at TEXT
);
CREATE TABLE IF NOT EXISTS invoices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  number TEXT NOT NULL UNIQUE,
  job_id INTEGER REFERENCES jobs(id),
  contact_id INTEGER NOT NULL REFERENCES contacts(id),
  status TEXT NOT NULL DEFAULT 'draft',
  issued_at TEXT,
  due_at TEXT,
  notes TEXT,
  tax_rate REAL NOT NULL DEFAULT 0,
  discount REAL NOT NULL DEFAULT 0,
  subtotal REAL NOT NULL DEFAULT 0,
  tax_amount REAL NOT NULL DEFAULT 0,
  total REAL NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'USD',
  public_token TEXT NOT NULL UNIQUE,
  stripe_checkout_session_id TEXT,
  stripe_payment_intent_id TEXT,
  stripe_payment_link_url TEXT,
  paid_at TEXT,
  paid_method TEXT,
  created_at TEXT,
  updated_at TEXT
);
CREATE TABLE IF NOT EXISTS job_line_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  quantity REAL NOT NULL DEFAULT 1,
  rate REAL NOT NULL DEFAULT 0,
  sort INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contact_id INTEGER NOT NULL REFERENCES contacts(id),
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  completed_at TEXT,
  notes TEXT,
  created_at TEXT,
  updated_at TEXT
, client_project_id INTEGER);
CREATE TABLE IF NOT EXISTS kpi_goals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  target REAL NOT NULL,
  period TEXT DEFAULT 'monthly',
  source TEXT DEFAULT 'manual',
  manual_value REAL DEFAULT 0,
  unit TEXT DEFAULT 'count',
  archived INTEGER DEFAULT 0,
  created_at TEXT, updated_at TEXT
);
CREATE TABLE IF NOT EXISTS listing_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT,
  company TEXT,
  email TEXT,
  phone TEXT,
  property_address TEXT,
  city_zip TEXT,
  property_type TEXT,
  property_type_other TEXT,
  sqft TEXT,
  services TEXT,
  services_other TEXT,
  preferred_date TEXT,
  alternate_date TEXT,
  go_live_date TEXT,
  access_notes TEXT,
  referral_source TEXT,
  referral_other TEXT,
  status TEXT,
  source TEXT,
  created_at TEXT DEFAULT (datetime('now'))
, referrer TEXT);
CREATE TABLE IF NOT EXISTS notifications ( id INTEGER PRIMARY KEY AUTOINCREMENT, recipient_email TEXT NOT NULL, kind TEXT, title TEXT NOT NULL, body TEXT, href TEXT, read_at TEXT, created_at TEXT );
CREATE TABLE IF NOT EXISTS opportunities (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, company_id INTEGER, primary_contact_id INTEGER, stage_id INTEGER NOT NULL, value_cents INTEGER, probability INTEGER, close_date TEXT, owner_email TEXT, service_category TEXT, next_action TEXT, next_action_at TEXT, lost_reason TEXT, won_at TEXT, lost_at TEXT, source TEXT, created_at TEXT, updated_at TEXT);
CREATE TABLE IF NOT EXISTS pipeline_stages (id INTEGER PRIMARY KEY AUTOINCREMENT, key TEXT NOT NULL UNIQUE, label TEXT NOT NULL, sort INTEGER NOT NULL DEFAULT 0, is_won INTEGER NOT NULL DEFAULT 0, is_lost INTEGER NOT NULL DEFAULT 0, default_probability INTEGER NOT NULL DEFAULT 0, is_system INTEGER NOT NULL DEFAULT 0, created_at TEXT, updated_at TEXT);
CREATE TABLE IF NOT EXISTS project_deliverables ( id INTEGER PRIMARY KEY AUTOINCREMENT, client_project_id INTEGER NOT NULL, title TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'planned', due_at TEXT, notes TEXT, created_at TEXT, updated_at TEXT );
CREATE TABLE IF NOT EXISTS project_members ( id INTEGER PRIMARY KEY AUTOINCREMENT, client_project_id INTEGER NOT NULL, email TEXT NOT NULL, role TEXT, created_at TEXT, UNIQUE (client_project_id, email) );
CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  key TEXT NOT NULL UNIQUE,
  color TEXT DEFAULT '#0d0d0c',
  archived INTEGER DEFAULT 0,
  next_num INTEGER DEFAULT 1,
  created_at TEXT, updated_at TEXT
);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT, updated_at TEXT);
CREATE TABLE IF NOT EXISTS signings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contact_id INTEGER REFERENCES contacts(id) ON DELETE CASCADE,
  document TEXT NOT NULL,
  status TEXT DEFAULT 'draft',
  sent_at TEXT, completed_at TEXT,
  link TEXT, ref_id TEXT, notes TEXT,
  external_signing_id TEXT, last_webhook_at TEXT,
  created_at TEXT, updated_at TEXT
);
CREATE TABLE IF NOT EXISTS site_overrides (
  path TEXT PRIMARY KEY,
  body TEXT NOT NULL,
  ct TEXT,
  h TEXT,
  note TEXT,
  updated_at TEXT
);
CREATE TABLE IF NOT EXISTS sponsors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  "company" TEXT,
  "industry" TEXT,
  "contact_name" TEXT,
  "email" TEXT,
  "phone" TEXT,
  "campaign" TEXT,
  "tier" TEXT,
  "history" TEXT,
  "target_audience" TEXT,
  "budget" TEXT,
  "notes" TEXT,
  "status" TEXT,
  source TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS tasks ( id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open', due_at TEXT, assignee_email TEXT, creator_email TEXT, contact_id INTEGER, company_id INTEGER, opportunity_id INTEGER, client_project_id INTEGER, followup_id INTEGER, kind TEXT, notes TEXT, completed_at TEXT, created_at TEXT, updated_at TEXT );
CREATE TABLE IF NOT EXISTS ticket_comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id INTEGER NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  body TEXT NOT NULL, author TEXT, created_at TEXT
);
CREATE TABLE IF NOT EXISTS ticket_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id INTEGER NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  field TEXT NOT NULL, from_value TEXT, to_value TEXT, at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS tickets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL REFERENCES projects(id),
  num INTEGER NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  type TEXT DEFAULT 'task',
  status TEXT DEFAULT 'to do',
  priority TEXT DEFAULT 'medium',
  assignee TEXT DEFAULT 'Matt',
  labels TEXT,
  due_date TEXT,
  points REAL,
  value_cents INTEGER,
  contact_id INTEGER REFERENCES contacts(id) ON DELETE SET NULL,
  followup_id INTEGER REFERENCES followups(id) ON DELETE SET NULL,
  parent_id INTEGER REFERENCES tickets(id) ON DELETE SET NULL,
  started_at TEXT, completed_at TEXT, created_at TEXT, updated_at TEXT,
  UNIQUE (project_id, num)
);
CREATE INDEX IF NOT EXISTS activities_at ON activities (at);
CREATE INDEX IF NOT EXISTS activities_contact ON activities (contact_id, at);
CREATE INDEX IF NOT EXISTS activities_subject ON activities (subject_type, subject_id, at);
CREATE INDEX IF NOT EXISTS admin_login_fails_ip_at ON admin_login_fails (ip, at);
CREATE INDEX IF NOT EXISTS ai_messages_created ON ai_messages (created_at);
CREATE INDEX IF NOT EXISTS audit_logs_actor ON audit_logs (actor_email, created_at);
CREATE INDEX IF NOT EXISTS audit_logs_entity ON audit_logs (entity_type, entity_id, created_at);
CREATE INDEX IF NOT EXISTS client_projects_category ON client_projects (category);
CREATE INDEX IF NOT EXISTS client_projects_company ON client_projects (company_id);
CREATE INDEX IF NOT EXISTS client_projects_contact ON client_projects (primary_contact_id);
CREATE INDEX IF NOT EXISTS client_projects_opportunity ON client_projects (opportunity_id);
CREATE INDEX IF NOT EXISTS client_projects_status ON client_projects (status);
CREATE INDEX IF NOT EXISTS companies_name ON companies (name COLLATE NOCASE);
CREATE INDEX IF NOT EXISTS contact_activities_contact ON contact_activities (contact_id, at);
CREATE INDEX IF NOT EXISTS contact_emails_contact ON contact_emails (contact_id);
CREATE INDEX IF NOT EXISTS contact_emails_email ON contact_emails (email);
CREATE INDEX IF NOT EXISTS contact_phones_contact ON contact_phones (contact_id);
CREATE INDEX IF NOT EXISTS contact_phones_digits ON contact_phones (digits);
CREATE INDEX IF NOT EXISTS contacts_company_id ON contacts (company_id);
CREATE UNIQUE INDEX IF NOT EXISTS contacts_email_uq ON contacts (email) WHERE email IS NOT NULL AND email != '';
CREATE INDEX IF NOT EXISTS contacts_owner ON contacts (owner_email);
CREATE INDEX IF NOT EXISTS contacts_src ON contacts (src_table, src_id);
CREATE INDEX IF NOT EXISTS crm_ai_suggestions_status ON crm_ai_suggestions (status, created_at);
CREATE INDEX IF NOT EXISTS crm_ai_suggestions_subject ON crm_ai_suggestions (kind, subject_type, subject_id);
CREATE INDEX IF NOT EXISTS crm_attachments_subject ON crm_attachments (subject_type, subject_id, created_at);
CREATE INDEX IF NOT EXISTS crm_import_batches_actor ON crm_import_batches (actor_email, created_at);
CREATE INDEX IF NOT EXISTS crm_lead_companies_domain ON crm_lead_companies (domain);
CREATE UNIQUE INDEX IF NOT EXISTS crm_lead_companies_ref ON crm_lead_companies (source_ref) WHERE source_ref IS NOT NULL AND source_ref != '';
CREATE INDEX IF NOT EXISTS crm_lead_companies_score ON crm_lead_companies (score);
CREATE INDEX IF NOT EXISTS crm_lead_job_items_job ON crm_lead_job_items (job_id, status);
CREATE INDEX IF NOT EXISTS crm_lead_people_company ON crm_lead_people (company_id);
CREATE INDEX IF NOT EXISTS crm_lead_people_email ON crm_lead_people (email);
CREATE INDEX IF NOT EXISTS crm_lead_people_status ON crm_lead_people (email_status);
CREATE INDEX IF NOT EXISTS crm_lead_reveals_at ON crm_lead_reveals (at);
CREATE INDEX IF NOT EXISTS crm_scout_findings_contact ON crm_scout_findings (contact_id, status, updated_at);
CREATE INDEX IF NOT EXISTS crm_scout_findings_status ON crm_scout_findings (status, priority, created_at);
CREATE INDEX IF NOT EXISTS crm_scout_runs_started ON crm_scout_runs (started_at);
CREATE INDEX IF NOT EXISTS crm_seq_enrollments_due ON crm_seq_enrollments (status, next_run_at);
CREATE UNIQUE INDEX IF NOT EXISTS crm_seq_enrollments_token ON crm_seq_enrollments (token);
CREATE INDEX IF NOT EXISTS crm_seq_events_seq ON crm_seq_events (sequence_id, kind, at);
CREATE INDEX IF NOT EXISTS crm_seq_steps_seq ON crm_seq_steps (sequence_id, position);
CREATE INDEX IF NOT EXISTS followups_contact ON followups (contact_id, due_at);
CREATE INDEX IF NOT EXISTS followups_due ON followups (status, due_at);
CREATE INDEX IF NOT EXISTS followups_gcal ON followups (gcal_event_id);
CREATE INDEX IF NOT EXISTS invoice_line_items_invoice ON invoice_line_items (invoice_id, sort, id);
CREATE INDEX IF NOT EXISTS invoice_payments_invoice ON invoice_payments (invoice_id, paid_at);
CREATE UNIQUE INDEX IF NOT EXISTS invoice_payments_stripe_event_uq ON invoice_payments (stripe_event_id) WHERE stripe_event_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS invoices_contact ON invoices (contact_id, created_at);
CREATE INDEX IF NOT EXISTS invoices_job ON invoices (job_id, created_at);
CREATE INDEX IF NOT EXISTS invoices_status ON invoices (status, updated_at);
CREATE UNIQUE INDEX IF NOT EXISTS invoices_stripe_session_uq ON invoices (stripe_checkout_session_id) WHERE stripe_checkout_session_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS invoices_token_uq ON invoices (public_token);
CREATE INDEX IF NOT EXISTS job_line_items_job ON job_line_items (job_id, sort, id);
CREATE INDEX IF NOT EXISTS jobs_contact ON jobs (contact_id, updated_at);
CREATE INDEX IF NOT EXISTS jobs_status ON jobs (status, updated_at);
CREATE INDEX IF NOT EXISTS notifications_recipient ON notifications (recipient_email, read_at, created_at);
CREATE INDEX IF NOT EXISTS opportunities_close ON opportunities (close_date);
CREATE INDEX IF NOT EXISTS opportunities_company ON opportunities (company_id);
CREATE INDEX IF NOT EXISTS opportunities_contact ON opportunities (primary_contact_id);
CREATE INDEX IF NOT EXISTS opportunities_owner ON opportunities (owner_email);
CREATE INDEX IF NOT EXISTS opportunities_stage ON opportunities (stage_id);
CREATE INDEX IF NOT EXISTS pipeline_stages_sort ON pipeline_stages (sort, id);
CREATE INDEX IF NOT EXISTS project_deliverables_project ON project_deliverables (client_project_id);
CREATE INDEX IF NOT EXISTS project_members_project ON project_members (client_project_id);
CREATE INDEX IF NOT EXISTS signings_contact ON signings (contact_id, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS signings_external_uq ON signings (external_signing_id) WHERE external_signing_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS signings_status ON signings (status, updated_at);
CREATE INDEX IF NOT EXISTS tasks_assignee ON tasks (assignee_email, status, due_at);
CREATE INDEX IF NOT EXISTS tasks_contact ON tasks (contact_id);
CREATE INDEX IF NOT EXISTS tasks_due ON tasks (status, due_at);
CREATE INDEX IF NOT EXISTS tasks_project ON tasks (client_project_id);
CREATE INDEX IF NOT EXISTS ticket_comments_t ON ticket_comments (ticket_id, created_at);
CREATE INDEX IF NOT EXISTS ticket_history_status ON ticket_history (field, to_value, at);
CREATE INDEX IF NOT EXISTS ticket_history_t ON ticket_history (ticket_id, at);
CREATE INDEX IF NOT EXISTS tickets_contact ON tickets (contact_id);
CREATE INDEX IF NOT EXISTS tickets_done ON tickets (completed_at);
CREATE INDEX IF NOT EXISTS tickets_parent ON tickets (parent_id);
CREATE INDEX IF NOT EXISTS tickets_status ON tickets (status, updated_at);
