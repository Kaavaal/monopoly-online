---
id: T1
title: "Add the rooms and room_members tables"
layer: "migration"
deps: []
acs: ["AC-07b", "AC-14"]
files_hint: ["migrations/0004_lobby_rooms.sql"]
owner: "Kaavaal"
estimate: "S"
status: "todo"
---

# T1 — Add the rooms and room_members tables

## Why

Rooms and membership need storage; the shape is fixed in [sad §4 choices 3 and 5, §5 Storage](../sad.md) and
[ADR-0001](../adr/0001-check-room-rules-in-one-synchronous-call-with-a-unique-membership-row.md). The unique
membership row is the storage backstop of the one-room rule (AC-07b), the cascade frees the seat of a deleted
player (AC-14).

## What

Write the live migration `migrations/0004_lobby_rooms.sql` (no staged copy exists for rooms; name per CLAUDE.md):

- `rooms`: `id TEXT PRIMARY KEY`, `created_at TEXT NOT NULL`, the columns the staged bootstrap insert of
  trade-offers writes (sad §4 choice 5)
- `room_members`: `room_id` → `rooms(id)`, `player_id` → `players(id) ON DELETE CASCADE`, `joined_at TEXT NOT
  NULL`; `player_id` unique (one row per player)
- no trigger or CHECK for the cap of 8: the cap lives in the service (ADR-0001, option 1)

## Definition of Done

- [ ] `migrate()` applies `0004_lobby_rooms` on a fresh in-memory db (`makeTestApp()`), and `pnpm check` is green
- [ ] the existing 124 tests pass and no existing test file changed
- [ ] by hand on the migrated db: a second `room_members` row for one player fails, and `DELETE FROM players`
      for a seated player removes their membership row (foreign keys are on in `openDb`)

## Notes

- Forward-only: after the commit the file is frozen; a fix is a new `0005_lobby_*.sql`. No down file.
- The trade-offers draft also uses `0004_lobby_rooms`; trade-offers renumbers its staged files (sad §11).
- Runs in parallel with T2.
