CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY, email TEXT UNIQUE NOT NULL, first_name TEXT NOT NULL,
  pw_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL);
CREATE TABLE IF NOT EXISTS duos (
  id SERIAL PRIMARY KEY, code CHAR(6) UNIQUE NOT NULL, name TEXT NOT NULL,
  owner_id INT NOT NULL REFERENCES users(id), partner_id INT REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','awaiting_confirm','active','ended')),
  code_expires_at TIMESTAMPTZ NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (partner_id IS NULL OR partner_id <> owner_id));
CREATE UNIQUE INDEX IF NOT EXISTS one_open_duo_owner ON duos(owner_id) WHERE status <> 'ended';
CREATE UNIQUE INDEX IF NOT EXISTS one_open_duo_partner ON duos(partner_id) WHERE status <> 'ended' AND partner_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS games (
  id SERIAL PRIMARY KEY, slug TEXT NOT NULL, version INT NOT NULL DEFAULT 1, type TEXT NOT NULL,
  name TEXT NOT NULL, config JSONB NOT NULL DEFAULT '{}', archived BOOLEAN NOT NULL DEFAULT false,
  UNIQUE (slug, version));
CREATE TABLE IF NOT EXISTS game_questions (
  id SERIAL PRIMARY KEY, game_id INT NOT NULL REFERENCES games(id), payload JSONB NOT NULL, answer_key JSONB, active BOOLEAN NOT NULL DEFAULT true);
CREATE TABLE IF NOT EXISTS competition_days (
  id SERIAL PRIMARY KEY, game_id INT NOT NULL REFERENCES games(id), week_id TEXT NOT NULL,
  modifier TEXT NOT NULL DEFAULT 'classic', opens_at TIMESTAMPTZ NOT NULL, closes_at TIMESTAMPTZ NOT NULL,
  CHECK (closes_at = opens_at + interval '24 hours'), UNIQUE (game_id, opens_at));
CREATE TABLE IF NOT EXISTS game_sessions (
  id SERIAL PRIMARY KEY, day_id INT NOT NULL REFERENCES competition_days(id), duo_id INT NOT NULL REFERENCES duos(id),
  user_id INT NOT NULL REFERENCES users(id), status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress','submitted')),
  answers JSONB NOT NULL DEFAULT '{}', wager INT NOT NULL DEFAULT 0, started_at TIMESTAMPTZ NOT NULL DEFAULT now(), submitted_at TIMESTAMPTZ,
  UNIQUE (day_id, user_id));
CREATE TABLE IF NOT EXISTS duo_results (
  id SERIAL PRIMARY KEY, day_id INT NOT NULL REFERENCES competition_days(id), duo_id INT NOT NULL REFERENCES duos(id),
  status TEXT NOT NULL, raw_score INT NOT NULL DEFAULT 0, final_score INT NOT NULL DEFAULT 0, eliminated BOOLEAN NOT NULL DEFAULT false,
  detail JSONB NOT NULL DEFAULT '{}', computed_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE (day_id, duo_id));
CREATE TABLE IF NOT EXISTS xp_ledger (
  id SERIAL PRIMARY KEY, duo_id INT NOT NULL REFERENCES duos(id), delta INT NOT NULL, reason TEXT NOT NULL,
  idem_key TEXT UNIQUE NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS weekly_freezes (
  week_id TEXT PRIMARY KEY, frozen_at TIMESTAMPTZ NOT NULL, snapshot JSONB NOT NULL);
CREATE TABLE IF NOT EXISTS qualifications (
  id SERIAL PRIMARY KEY, week_id TEXT NOT NULL REFERENCES weekly_freezes(week_id), duo_id INT NOT NULL REFERENCES duos(id),
  rank INT NOT NULL, status TEXT NOT NULL DEFAULT 'qualified', UNIQUE (week_id, duo_id), UNIQUE (week_id, rank));
CREATE TABLE IF NOT EXISTS audit_logs (
  id SERIAL PRIMARY KEY, actor_id INT, action TEXT NOT NULL, detail JSONB NOT NULL DEFAULT '{}', at TIMESTAMPTZ NOT NULL DEFAULT now());
