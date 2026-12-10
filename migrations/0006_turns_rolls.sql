-- A player's position is the `to` of their latest roll; no roll yet means Go (space 0).
CREATE TABLE rolls (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  die1 INTEGER NOT NULL CHECK (die1 BETWEEN 1 AND 6),
  die2 INTEGER NOT NULL CHECK (die2 BETWEEN 1 AND 6),
  from_space INTEGER NOT NULL CHECK (from_space BETWEEN 0 AND 39),
  to_space INTEGER NOT NULL CHECK (to_space BETWEEN 0 AND 39),
  salary INTEGER NOT NULL CHECK (salary >= 0),
  created_at TEXT NOT NULL
);
CREATE INDEX rolls_player_id ON rolls (player_id);
