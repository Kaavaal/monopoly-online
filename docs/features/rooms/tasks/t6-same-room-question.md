---
id: T6
title: "Answer the same-room question on LobbyApi"
layer: "wiring"
deps: ["T4"]
acs: ["AC-13"]
files_hint: ["src/lobby/module.ts", "src/lobby/app/roomService.ts", "test/lobby/room.test.ts"]
owner: "Kaavaal"
estimate: "S"
status: "todo"
---

# T6 — Answer the same-room question on LobbyApi

## Why

[PRD US-05](../PRD.md), AC-13: trade offers ask lobby whether two players are in the same room and cannot
detect a wrong answer ([sad §1](../sad.md) quality goal 2, §4 choice 4).

## What

- `roomService.ts`: `sameRoom(a, b)`: true only when both players are members of one room; false when either is
  in no room, they are in different rooms, or either does not exist. The rule stays in lobby, not in the caller
  (sad §4 choice 4)
- `module.ts`: `LobbyApi` gains `rooms: { sameRoom(a: string, b: string): boolean }` (sad §5)
- `room.test.ts`: the QG-2 test

## Definition of Done

- [ ] a test seats players through HTTP on `makeTestApp()`, builds `createLobbyModule({ db })` on the same db and
      asserts `api.rooms.sameRoom` for 5 cases: same room → true; different rooms, one in no room, both in no
      room, one unknown id → false (AC-13, [sad §10 QG-2](../sad.md))
- [ ] `pnpm check` green; the existing 124 tests pass and no existing test file changed

## Notes

- This test is the one departure from HTTP-only tests, agreed in sad §10 QG-2: `LobbyApi` has no route.
- `board` and `src/app.ts` do not change: `board` only reads `players`.
