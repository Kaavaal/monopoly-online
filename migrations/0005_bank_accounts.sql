CREATE TABLE accounts (
  player_id TEXT PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
  balance INTEGER NOT NULL CHECK (balance >= 0)
);
