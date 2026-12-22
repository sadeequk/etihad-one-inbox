// Idempotent schema, applied on every start.
export const SCHEMA_SQL = /* sql */ `
-- One Inbox schema. Idempotent: safe to run on every start.

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  email         TEXT UNIQUE NOT NULL,
  name          TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('admin', 'staff')),
  department    TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Reference data the agent looks up (read-only for the agent).
CREATE TABLE IF NOT EXISTS customers (
  id         SERIAL PRIMARY KEY,
  name       TEXT NOT NULL,
  phone      TEXT,
  cnic       TEXT,
  address    TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS dealers (
  id     SERIAL PRIMARY KEY,
  name   TEXT NOT NULL,
  agency TEXT NOT NULL,
  phone  TEXT,
  city   TEXT
);

CREATE TABLE IF NOT EXISTS plots (
  id         SERIAL PRIMARY KEY,
  plot_no    TEXT UNIQUE NOT NULL,
  block      TEXT NOT NULL,
  size_marla INT NOT NULL,
  category   TEXT NOT NULL DEFAULT 'residential',
  status     TEXT NOT NULL CHECK (status IN ('available', 'booked', 'sold')),
  list_price BIGINT NOT NULL,
  owner_id   INT REFERENCES customers(id),
  dealer_id  INT REFERENCES dealers(id)
);

CREATE TABLE IF NOT EXISTS installments (
  id          SERIAL PRIMARY KEY,
  plot_id     INT NOT NULL REFERENCES plots(id),
  seq         INT NOT NULL,
  due_date    DATE NOT NULL,
  amount      BIGINT NOT NULL,
  paid_amount BIGINT NOT NULL DEFAULT 0,
  late_fee    BIGINT NOT NULL DEFAULT 0,
  status      TEXT NOT NULL CHECK (status IN ('due', 'partial', 'paid'))
);

CREATE TABLE IF NOT EXISTS payments (
  id           SERIAL PRIMARY KEY,
  plot_id      INT NOT NULL REFERENCES plots(id),
  amount       BIGINT NOT NULL,
  method       TEXT,
  reference    TEXT,
  deposited_on DATE,
  posted_on    DATE,
  note         TEXT,
  source       TEXT NOT NULL DEFAULT 'system',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Inbox.
CREATE TABLE IF NOT EXISTS messages (
  id                 SERIAL PRIMARY KEY,
  channel            TEXT NOT NULL DEFAULT 'whatsapp',
  sender_name        TEXT,
  sender_phone       TEXT,
  kind               TEXT NOT NULL CHECK (kind IN ('text', 'voice', 'image')),
  body               TEXT,
  media              BYTEA,
  media_mime         TEXT,
  media_name         TEXT,
  extracted_text     TEXT,
  extraction         JSONB,
  status             TEXT NOT NULL DEFAULT 'processing'
                     CHECK (status IN ('processing', 'needs_info', 'review', 'done', 'failed')),
  follow_up_question TEXT,
  clarifications     JSONB NOT NULL DEFAULT '[]',
  summary            TEXT,
  language           TEXT,
  injection_flag     BOOLEAN NOT NULL DEFAULT false,
  injection_note     TEXT,
  trace              JSONB NOT NULL DEFAULT '[]',
  error              TEXT,
  created_by         INT REFERENCES users(id),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- What the agent proposes. Nothing here is a real record until a person approves it.
CREATE TABLE IF NOT EXISTS drafts (
  id          SERIAL PRIMARY KEY,
  message_id  INT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  department  TEXT NOT NULL,
  record_type TEXT NOT NULL,
  data        JSONB NOT NULL,
  summary     TEXT,
  confidence  REAL,
  evidence    JSONB NOT NULL DEFAULT '[]',
  checks      JSONB NOT NULL DEFAULT '[]',
  status      TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'superseded')),
  reviewed_by INT REFERENCES users(id),
  reviewed_at TIMESTAMPTZ,
  review_note TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Approved department records: written only by the approve endpoint.
CREATE TABLE IF NOT EXISTS records (
  id          SERIAL PRIMARY KEY,
  draft_id    INT UNIQUE NOT NULL REFERENCES drafts(id),
  message_id  INT NOT NULL REFERENCES messages(id),
  department  TEXT NOT NULL,
  record_type TEXT NOT NULL,
  data        JSONB NOT NULL,
  approved_by INT NOT NULL REFERENCES users(id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_log (
  id         SERIAL PRIMARY KEY,
  user_id    INT REFERENCES users(id),
  action     TEXT NOT NULL,
  entity     TEXT NOT NULL,
  entity_id  INT,
  detail     JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_messages_status ON messages(status);
CREATE INDEX IF NOT EXISTS idx_drafts_message ON drafts(message_id);
CREATE INDEX IF NOT EXISTS idx_drafts_dept_status ON drafts(department, status);
CREATE INDEX IF NOT EXISTS idx_records_dept ON records(department);
`;
