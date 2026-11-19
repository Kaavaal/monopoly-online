---
id: T4
title: "Join a room"
layer: "ports"
deps: ["T3"]
acs: ["AC-03", "AC-04", "AC-05", "AC-06", "AC-07", "AC-08", "AC-09", "AC-12"]
files_hint: ["src/lobby/infra/sqlite/roomRepo.ts", "src/lobby/app/roomService.ts", "src/lobby/infra/http/roomRoutes.ts", "test/lobby/room.test.ts"]
owner: "Kaavaal"
estimate: "M"
status: "todo"
---

# T4 — Join a room

## Why

[PRD US-02](../PRD.md), AC-03 to AC-06, and the flow drawn in [sad §6 critical flow 1](../sad.md). The join
check is where [ADR-0001](../adr/0001-check-room-rules-in-one-synchronous-call-with-a-unique-membership-row.md)
lives: the cap has no backstop in storage.

## What

- `roomRepo.ts`: add a membership row
- `roomService.ts`: `join(roomId, playerId)` per sad §6 flow 1: room and player exist (`notFound`), player is not
  already in this room, not in another room, room is not full (`conflict` for each, with the PRD wording), then
  write and return the room. No `await` between the first read and the write; a comment at the check names the
  rule (sad §11)
- `roomRoutes.ts`: a join route with params, body and response schemas, returning the room with all its members
- `room.test.ts`: tests below

## Definition of Done

- [ ] HTTP tests pass: join an empty room and a room with members (AC-03); join a room with 8 members is 409,
      room unchanged (AC-04); join while in another room is 409, player stays (AC-05); join own room again is
      409, counted once (AC-06); bad id 400 (AC-08); unknown room or player 404 (AC-09); a room with 8 members
      looks up as full (AC-12)
- [ ] two joins sent together (`Promise.all` over `app.inject`) into a room with 7 members: one 200, one 409,
      8 members (AC-07, single round; T7 runs 100)
- [ ] `pnpm check` green; the existing 124 tests pass and no existing test file changed

## Notes

- The order of refusals when several apply is fixed here (sad §6: "the contract stage fixes it"); record it in
  the route test names.
- Shares a lane with T3, T5–T7.
