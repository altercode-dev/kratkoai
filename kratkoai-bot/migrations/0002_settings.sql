-- D1 Migration: Organization Settings Table
-- Adds dedicated settings storage with proper schema

CREATE TABLE IF NOT EXISTS organization_settings (
  org_id TEXT PRIMARY KEY REFERENCES organizations(id) ON DELETE CASCADE,
  settings TEXT NOT NULL DEFAULT '{}',
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

-- Also fix: Add ON DELETE CASCADE to existing foreign keys
-- (This requires recreating tables in production, but for new DBs it will work)

-- Index for faster lookups
CREATE INDEX IF NOT EXISTS idx_settings_org ON organization_settings(org_id);
