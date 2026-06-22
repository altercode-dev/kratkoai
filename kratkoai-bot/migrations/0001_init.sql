-- D1 Migration: Initial Schema
-- Tables for KratkoAI multi-tenant support

CREATE TABLE IF NOT EXISTS organizations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  settings TEXT DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS chats (
  id TEXT PRIMARY KEY,
  chat_id INTEGER NOT NULL,
  org_id TEXT NOT NULL REFERENCES organizations(id),
  sender_name TEXT NOT NULL DEFAULT 'Unknown',
  sender_username TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new'
    CHECK(status IN ('new','processing','resolved','closed','escalated')),
  priority TEXT NOT NULL DEFAULT 'P2'
    CHECK(priority IN ('P1','P2','P3')),
  category TEXT NOT NULL DEFAULT 'Other',
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  sla_minutes INTEGER NOT NULL DEFAULT 120
);
CREATE INDEX IF NOT EXISTS idx_chats_org ON chats(org_id);
CREATE INDEX IF NOT EXISTS idx_chats_status ON chats(org_id, status);
CREATE INDEX IF NOT EXISTS idx_chats_updated ON chats(org_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_id TEXT NOT NULL REFERENCES chats(id),
  role TEXT NOT NULL CHECK(role IN ('user','manager','system')),
  text TEXT NOT NULL,
  ai_suggestion TEXT,
  ai_confidence INTEGER CHECK(ai_confidence BETWEEN 0 AND 100),
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_messages_chat ON messages(chat_id, created_at);

CREATE TABLE IF NOT EXISTS knowledge_base (
  org_id TEXT PRIMARY KEY REFERENCES organizations(id),
  content TEXT NOT NULL DEFAULT '',
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS bot_tokens (
  org_id TEXT PRIMARY KEY REFERENCES organizations(id),
  bot_token TEXT NOT NULL UNIQUE,
  bot_username TEXT DEFAULT '',
  connected_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_bot_token ON bot_tokens(bot_token);
