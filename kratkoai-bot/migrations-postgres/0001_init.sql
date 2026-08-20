-- KratkoAI — PostgreSQL schema
--
-- Ported from the D1/SQLite migrations (migrations/0001-0003). Differences
-- from the SQLite original are deliberate and listed here:
--
-- 1. Organisations are created on demand by the application before any
--    dependent write. In the SQLite schema every table carried a foreign key
--    to `organizations` but nothing ever inserted a row, so every write failed
--    its constraint. PostgreSQL enforces foreign keys unconditionally, so the
--    application must establish the parent row -- see OrganizationRepository.
--
-- 2. Timestamps are `timestamptz` rather than unix integers. The SQLite schema
--    mixed units: `organization_settings.updated_at` held milliseconds while
--    every other table held seconds.
--
-- 3. `organizations.settings` is gone. It duplicated `organization_settings`,
--    which is now the only place settings live.
--
-- 4. Message ids use an identity column instead of AUTOINCREMENT.

CREATE TABLE IF NOT EXISTS organizations (
  id          text PRIMARY KEY,
  name        text NOT NULL DEFAULT '',
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS chats (
  id               text PRIMARY KEY,
  chat_id          bigint NOT NULL,
  org_id           text NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  sender_name      text NOT NULL DEFAULT 'Unknown',
  sender_username  text NOT NULL DEFAULT '',
  status           text NOT NULL DEFAULT 'new'
                     CHECK (status IN ('new','processing','resolved','closed','escalated')),
  priority         text NOT NULL DEFAULT 'P2'
                     CHECK (priority IN ('P1','P2','P3')),
  category         text NOT NULL DEFAULT 'Other',
  sla_minutes      integer NOT NULL DEFAULT 120,
  version          integer NOT NULL DEFAULT 1,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chats_org         ON chats (org_id);
CREATE INDEX IF NOT EXISTS idx_chats_org_status  ON chats (org_id, status);
CREATE INDEX IF NOT EXISTS idx_chats_org_updated ON chats (org_id, updated_at DESC);

-- Telegram chat ids are unique per organisation, not globally: two tenants can
-- each have a customer whose Telegram chat id happens to collide.
CREATE UNIQUE INDEX IF NOT EXISTS idx_chats_org_chatid ON chats (org_id, chat_id);

CREATE TABLE IF NOT EXISTS messages (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  chat_id        text NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  role           text NOT NULL CHECK (role IN ('user','manager','system')),
  text           text NOT NULL,
  ai_suggestion  text,
  ai_confidence  integer CHECK (ai_confidence BETWEEN 0 AND 100),
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_messages_chat ON messages (chat_id, created_at);

-- Guards against the duplicate messages Telegram retries used to produce:
-- a retried webhook replays the same (chat, role, text, timestamp).
CREATE UNIQUE INDEX IF NOT EXISTS idx_messages_dedupe
  ON messages (chat_id, role, md5(text), created_at);

CREATE TABLE IF NOT EXISTS knowledge_base (
  org_id      text PRIMARY KEY REFERENCES organizations(id) ON DELETE CASCADE,
  content     text NOT NULL DEFAULT '',
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS bot_tokens (
  org_id        text PRIMARY KEY REFERENCES organizations(id) ON DELETE CASCADE,
  bot_token     text NOT NULL UNIQUE,
  bot_username  text NOT NULL DEFAULT '',
  connected_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_bot_tokens_token ON bot_tokens (bot_token);

CREATE TABLE IF NOT EXISTS organization_settings (
  org_id      text PRIMARY KEY REFERENCES organizations(id) ON DELETE CASCADE,
  settings    jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at  timestamptz NOT NULL DEFAULT now()
);
