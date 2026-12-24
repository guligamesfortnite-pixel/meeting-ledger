CREATE TABLE players (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  key TEXT NOT NULL UNIQUE,          -- the name in lower case, so Pip and pip are the same player
  pass TEXT NOT NULL,                -- salted scrypt hash, never the password itself
  best INTEGER NOT NULL DEFAULT 0,
  best_at TIMESTAMPTZ,
  wins INTEGER NOT NULL DEFAULT 0,
  save JSONB NOT NULL DEFAULT '{}',  -- cheese, skins and story pages
  rev INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX players_best ON players (best DESC, best_at);
CREATE INDEX players_wins ON players (wins DESC);

CREATE TABLE sessions (
  token TEXT PRIMARY KEY,            -- hash of the cookie, so a leaked table logs nobody in
  player BIGINT NOT NULL REFERENCES players ON DELETE CASCADE,
  run_at TIMESTAMPTZ,                -- when the current run began
  used_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX sessions_player ON sessions (player);

CREATE TABLE daily_scores (
  day DATE NOT NULL,
  player BIGINT NOT NULL REFERENCES players ON DELETE CASCADE,
  score INTEGER NOT NULL,
  at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (day, player)
);
CREATE INDEX daily_scores_top ON daily_scores (day, score DESC, at);

CREATE TABLE tries (                 -- slows down password guessing; rows live for one hour
  key TEXT NOT NULL,
  at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX tries_key ON tries (key, at);
CREATE INDEX tries_at ON tries (at);
