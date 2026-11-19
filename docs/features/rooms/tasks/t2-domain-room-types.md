---
id: T2
title: "Declare the room domain: types, capacity, repository interface"
layer: "domain"
deps: []
acs: ["AC-04"]
files_hint: ["src/lobby/domain/room.ts"]
owner: "Kaavaal"
estimate: "S"
status: "todo"
---

# T2 — Declare the room domain: types, capacity, repository interface

## Why

The slice anatomy starts in `domain/` ([ARCHITECTURE.md](../../../../ARCHITECTURE.md) §Slice anatomy,
[sad §5](../sad.md)). The capacity of 8 is a game rule and belongs where the domain can see it
([ADR-0001](../adr/0001-check-room-rules-in-one-synchronous-call-with-a-unique-membership-row.md), why not
option 2).

## What

`src/lobby/domain/room.ts`, next to `domain/player.ts` and in its style:

- `ROOM_CAPACITY = 8`
- `Room` (id, createdAt, members), `RoomMember` (playerId, name, joinedAt), a helper that tells whether a room
  is full
- `RoomRepository` interface: what T3–T5 need to create a room with its first member, add and remove a member,
  find a room with its members by name, list rooms, find the room a player is in

## Definition of Done

- [ ] `pnpm typecheck` and `pnpm arch:check` are green; `room.ts` imports nothing but `shared/errors`
- [ ] the existing 124 tests pass and no existing test file changed

## Notes

- No HTTP test is possible yet: behaviour is tested through HTTP from T3 on (CLAUDE.md).
- The interface may grow in T3–T5; that is fine, it stays in this file.
- Runs in parallel with T1.
