CREATE TABLE rooms (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL
);
-- One row per player: the storage backstop of the one-room rule (ADR-0001). The cap of 8 lives in the service.
-- Deleting a player removes their membership row and frees the seat (AC-14).
CREATE TABLE room_members (
  room_id TEXT NOT NULL REFERENCES rooms (id),
  player_id TEXT NOT NULL UNIQUE REFERENCES players (id) ON DELETE CASCADE,
  joined_at TEXT NOT NULL
);
CREATE INDEX room_members_room_id ON room_members (room_id);
