-- Demo Data schema for fictional entries only. Apply manually to Neon before `npm run db:seed`.
-- Timestamps are TIMESTAMPTZ(3); the repository converts pg Date values to ISO 8601 strings.

CREATE TABLE IF NOT EXISTS demo_procrastination_entries (
  id UUID PRIMARY KEY,
  seed_key TEXT NOT NULL UNIQUE,
  task_description TEXT NOT NULL,
  procrastination_reason TEXT NOT NULL,
  recorded_at TIMESTAMPTZ(3) NOT NULL,
  owner_id TEXT NOT NULL CHECK (owner_id = 'public_demo')
);

CREATE TABLE IF NOT EXISTS demo_strategy_attempts (
  id UUID PRIMARY KEY,
  entry_id UUID NOT NULL UNIQUE REFERENCES demo_procrastination_entries (id),
  strategy_code TEXT NOT NULL,
  feedback TEXT CHECK (
    feedback IS NULL OR feedback IN ('helped', 'partially_helped', 'not_helped')
  ),
  feedback_recorded_at TIMESTAMPTZ(3),
  CONSTRAINT demo_strategy_attempts_feedback_date_matches
    CHECK ((feedback IS NULL) = (feedback_recorded_at IS NULL))
);
