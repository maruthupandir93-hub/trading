-- Run this in your Supabase SQL Editor (Dashboard > SQL Editor > New Query)

-- Drop old table if it exists with wrong schema
-- DROP TABLE IF EXISTS checkins;

CREATE TABLE IF NOT EXISTS checkins (
  id            INTEGER PRIMARY KEY DEFAULT 1,  -- numeric id, not UUID
  current_value NUMERIC  NOT NULL DEFAULT 1.95,
  daily_rate    NUMERIC  NOT NULL DEFAULT 0.009,
  history       JSONB    NOT NULL DEFAULT '[]',
  checked_days  JSONB    NOT NULL DEFAULT '{}',
  updated_at    TIMESTAMPTZ DEFAULT now()
);

-- Allow anon reads and writes (needed for the app without auth)
ALTER TABLE checkins ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all anon reads"
  ON checkins FOR SELECT USING (true);

CREATE POLICY "Allow all anon inserts"
  ON checkins FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow all anon updates"
  ON checkins FOR UPDATE USING (true);

-- Insert the single default row so the app always finds data
INSERT INTO checkins (id, current_value, daily_rate, history, checked_days)
VALUES (1, 1.95, 0.009, '[]', '{}')
ON CONFLICT (id) DO NOTHING;
