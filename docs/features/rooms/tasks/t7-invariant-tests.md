---
id: T7
title: "Prove the invariants under concurrency and player deletion"
layer: "tests"
deps: ["T4"]
acs: ["AC-07", "AC-07b", "AC-14"]
files_hint: ["test/lobby/room.test.ts"]
owner: "Kaavaal"
estimate: "M"
status: "todo"
---

# T7 — Prove the invariants under concurrency and player deletion

## Why

[PRD §6 NFR](../PRD.md) (0 violations after ≥100 rounds), AC-07, AC-07b, AC-14. This test is the guard
[ADR-0001](../adr/0001-check-room-rules-in-one-synchronous-call-with-a-unique-membership-row.md) relies on: the
cap has no backstop in storage.

## What

`room.test.ts`, two blocks:

- **QG-1** per [sad §10](../sad.md): at least 100 rounds; each round sends together (`Promise.all` over
  `app.inject`) two joins into a room with 7 members, and one player joining two rooms or joining one and
  creating another. After the run, a query on the test db finds no room with more than 8 membership rows and no
  player with more than one
- **QG-3** per sad §10: fill a room with 8 players, `DELETE /players/:id` one of them (not refused), look the room
  up (7 members, not full), join with another player; a second case deletes the only member and finds an empty
  room (AC-14)

## Definition of Done

- [ ] the QG-1 test passes inside `pnpm check` with 0 violations over ≥100 rounds (AC-07, AC-07b)
- [ ] the QG-3 tests pass (AC-14)
- [ ] `pnpm check` green; the existing 124 tests pass and no existing test file changed

## Notes

- Expected to pass on the code of T1 and T4 as is (check-then-write + unique row + cascade). If it goes red,
  the fix goes into `roomService.ts` / `roomRepo.ts` in this task, never into the test.
- Keep the run fast: one `makeTestApp()` per round or a shared one with fresh players; well under a second
  matters for `pnpm check`.
