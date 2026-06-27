-- D1 Migration: Add ON DELETE CASCADE to foreign keys
-- D1/SQLite does not support ALTER TABLE to modify constraints,
-- so we must recreate tables with CASCADE and copy data.

-- 1. Recreate messages table (depends on chats)
CREATE TABLE IF NOT EXISTS messages_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK(role IN ('user','manager','system')),
  text TEXT NOT NULL,
  ai_suggestion TEXT,
  ai_confidence INTEGER CHECK(ai_confidence BETWEEN 0 AND 100),
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
INSERT INTO messages_new (id, chat_id, role, text, ai_suggestion, ai_confidence, created_at)
  SELECT id, chat_id, role, text, ai_suggestion, ai_confidence, created_at FROM messages;
DROP TABLE messages;
ALTER TABLE messages_new RENAME TO messages;
CREATE INDEX IF NOT EXISTS idx_messages_chat ON messages(chat_id, created_at);

-- 2. Recreate chats table (depends on organizations)
CREATE TABLE IF NOT EXISTS chats_new (
  id TEXT PRIMARY KEY,
  chat_id INTEGER NOT NULL,
  org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  sender_name TEXT NOT NULL DEFAULT 'Unknown',
  sender_username TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new'
    CHECK(status IN ('new','processing','resolved','closed','escalated')),
  priority TEXT NOT NULL DEFAULT 'P2'
    CHECK(priority IN ('P1','P2','P3')),
  category TEXT NOT NULL DEFAULT 'Other',
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  sla_minutes INTEGER NOT NULL DEFAULT 120,
  version INTEGER NOT NULL DEFAULT 1
);
INSERT INTO chats_new (id, chat_id, org_id, sender_name, sender_username, status, priority, category, created_at, updated_at, sla_minutes, version)
  SELECT id, chat_id, org_id, sender_name, sender_username, status, priority, category, created_at, updated_at, sla_minutes, COALESCE(version, 1) FROM chats;
DROP TABLE chats;
ALTER TABLE chats_new RENAME TO chats;
CREATE INDEX IF NOT EXISTS idx_chats_org ON chats(org_id);
CREATE INDEX IF NOT EXISTS idx_chats_status ON chats(org_id, status);
CREATE INDEX IF NOT EXISTS idx_chats_updated ON chats(org_id, updated_at DESC);

-- 3. Recreate knowledge_base table (depends on organizations)
CREATE TABLE IF NOT EXISTS knowledge_base_new (
  org_id TEXT PRIMARY KEY REFERENCES organizations(id) ON DELETE CASCADE,
  content TEXT NOT NULL DEFAULT '',
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);
INSERT INTO knowledge_base_new (org_id, content, updated_at)
  SELECT org_id, content, updated_at FROM knowledge_base;
DROP TABLE knowledge_base;
ALTER TABLE knowledge_base_new RENAME TO knowledge_base;

-- 4. Recreate bot_tokens table (depends on organizations)
CREATE TABLE IF NOT EXISTS bot_tokens_new (
  org_id TEXT PRIMARY KEY REFERENCES organizations(id) ON DELETE CASCADE,
  bot_token TEXT NOT NULL UNIQUE,
  bot_username TEXT DEFAULT '',
  connected_at INTEGER NOT NULL DEFAULT (unixepoch())
);
INSERT INTO bot_tokens_new (org_id, bot_token, bot_username, connected_at)
  SELECT org_id, bot_token, bot_username, connected_at FROM bot_tokens;
DROP TABLE bot_tokens;
ALTER TABLE bot_tokens_new RENAME TO bot_tokens;
CREATE INDEX IF NOT EXISTS idx_bot_token ON bot_tokens(bot_token);
