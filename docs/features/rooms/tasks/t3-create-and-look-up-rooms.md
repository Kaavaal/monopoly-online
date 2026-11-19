---
id: T3
title: "Create a room and look up rooms over HTTP"
layer: "ports"
deps: ["T1", "T2"]
acs: ["AC-01", "AC-02", "AC-08", "AC-09", "AC-12"]
files_hint: ["src/lobby/infra/sqlite/roomRepo.ts", "src/lobby/app/roomService.ts", "src/lobby/infra/http/roomRoutes.ts", "src/lobby/module.ts", "test/lobby/room.test.ts"]
owner: "Kaavaal"
estimate: "M"
status: "todo"
---

# T3 — Create a room and look up rooms over HTTP

## Why

The first vertical slice: [PRD US-01, US-04](../PRD.md), AC-01, AC-02, AC-12, with the refusals of AC-08 and
AC-09. It lays down the repo, service, routes and test file the later tasks extend
([sad §5](../sad.md) internal decomposition).

## What

- `infra/sqlite/roomRepo.ts`: insert a room and its first membership row in one SQLite transaction (sad §5,
  ADR-0001 neutral consequence); find a room with members by name; list rooms; find the room of a player
- `app/roomService.ts`: `create(playerId)`, `list()`, `get(id)`; takes the room repo and the lobby player repo
  (sad §5). Create checks the player exists (`notFound`), then that the player is in no room (`conflict`), then
  writes, with no `await` in between (ADR-0001)
- `infra/http/roomRoutes.ts`: `POST /rooms` (body names the player, 201), `GET /rooms`, `GET /rooms/:id`, with
  JSON schemas for params, body and response; ids are `format: uuid`, so a bad id is 400 `invalid` (AC-08). The
  room in a response shows its members by name and whether it is full (AC-12)
- `module.ts`: build roomRepo → roomService → roomRoutes and register them
- `test/lobby/room.test.ts`: new file, HTTP tests through `makeTestApp()`

There is no `openapi.yaml`: the route schemas written here are the contract. Exact paths and body field names
are the implementer's call within the existing `/players` style.

## Definition of Done

- [ ] HTTP tests pass: create seats the creator as the only member (AC-01); create by a seated player is 409
      and no room is added (AC-02); a bad player id or room id is 400 (AC-08); an unknown player on create or an
      unknown room on `GET /rooms/:id` is 404 (AC-09); `GET /rooms` and `GET /rooms/:id` show members by name
      and `full` (AC-12)
- [ ] `pnpm check` green; the existing 124 tests pass and no existing test file changed

## Notes

- Shares a lane with T4–T7 (`roomService.ts`, `roomRoutes.ts`, `room.test.ts`).
- AC-12's "full room" and "empty room" cases need join and leave; T4 and T5 add those assertions.
- Player files (`app/service.ts`, `infra/http/routes.ts`, `playerRepo.ts`) stay unchanged (sad §5).
