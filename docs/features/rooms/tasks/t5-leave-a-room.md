---
id: T5
title: "Leave a room"
layer: "ports"
deps: ["T3"]
acs: ["AC-08", "AC-09", "AC-10", "AC-11", "AC-12"]
files_hint: ["src/lobby/infra/sqlite/roomRepo.ts", "src/lobby/app/roomService.ts", "src/lobby/infra/http/roomRoutes.ts", "test/lobby/room.test.ts"]
owner: "Kaavaal"
estimate: "S"
status: "todo"
---

# T5 — Leave a room

## Why

[PRD US-03](../PRD.md), AC-10 and AC-11, with the refusals of AC-08 and AC-09. An empty room stays
([CONTEXT.md](../CONTEXT.md), "empty room"; [sad §11](../sad.md) accepted debt).

## What

- `roomRepo.ts`: delete a membership row; the room row stays
- `roomService.ts`: `leave(roomId, playerId)`: room and player exist (`notFound`), the player is a member of
  this room (`conflict` otherwise, AC-11), then delete the row
- `roomRoutes.ts`: a leave route with params and response schemas (204, like `DELETE /players/:id`)
- `room.test.ts`: tests below

## Definition of Done

- [ ] HTTP tests pass: a member leaves, the room stays with one member fewer (AC-10); the last member leaves and
      the room looks up as an empty room with no members (AC-10, AC-12); leave by a non-member is 409, members unchanged (AC-11); bad id 400 (AC-08);
      unknown room or player 404 (AC-09)
- [ ] `pnpm check` green; the existing 124 tests pass and no existing test file changed

## Notes

- Independent of T4 by `deps`, but shares its lane (same files), so it runs before or after T4, not alongside.
- If T4 is already in, add the "empty room can be joined" assertion here; otherwise T4 adds it.
