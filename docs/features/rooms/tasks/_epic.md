# Epic — rooms

> **PRD:** [PRD.md](../PRD.md) · **Design:** [sad.md](../sad.md) · **ADRs:** [ADR-0001](../adr/0001-check-room-rules-in-one-synchronous-call-with-a-unique-membership-row.md) · **Glossary:** [CONTEXT.md](../CONTEXT.md)
>
> No `data-model.md`, `contracts/openapi.yaml` or staged migration exists for rooms (size S). The storage shape
> comes from [sad.md §5](../sad.md) and [ADR-0001](../adr/0001-check-room-rules-in-one-synchronous-call-with-a-unique-membership-row.md);
> T1 writes the live `migrations/0004_lobby_rooms.sql` directly, and T3 fixes the HTTP contract in code (route
> JSON schemas).

## Goal

Players create, join, leave and look up rooms of at most 8, a player is never in two rooms even under
simultaneous requests, and trade offers can ask lobby whether two players share a room ([PRD §2](../PRD.md)).
Lobby meets 2 of the 3 requirements trade-offers SAD §5 puts on it ([PRD §7](../PRD.md), KPI 1).

## Scope

- **In:** the `lobby` context only ([sad §5](../sad.md)): `migrations/0004_lobby_rooms.sql`,
  `src/lobby/domain/room.ts`, `src/lobby/app/roomService.ts`, `src/lobby/infra/sqlite/roomRepo.ts`,
  `src/lobby/infra/http/roomRoutes.ts`, `src/lobby/module.ts`, `test/lobby/room.test.ts`. Backend only
  (`target_surfaces: [backend-service]`), so no `ui` tasks.
- **Out:** everything in [PRD §3](../PRD.md): player secret, host/invite codes/room names, starting or locking a
  game, the bootstrap room, deleting rooms. Player files, `board`, `src/app.ts` and the 124 existing tests do not
  change.

## Task map

```mermaid
flowchart LR
    T1["T1 migration: rooms tables"] --> T3["T3 create and look up rooms"]
    T2["T2 domain: room types"] --> T3
    T3 --> T4["T4 join a room"]
    T3 --> T5["T5 leave a room"]
    T4 --> T6["T6 same-room question"]
    T4 --> T7["T7 invariant tests"]
```

**Parallel branch:** T1 and T2 start together. After T3, T5 and T4 are independent by `deps`, and after T4 so
are T6 and T7, but T3–T7 share `files_hint` (`roomService.ts`, `roomRoutes.ts`, `room.test.ts`), so
`implement-tasks` runs them in one lane, one after another.

## Tasks

See [tracker.md](./tracker.md) for status. Machine contract: [tasks.json](./tasks.json).

| # | Task | Layer | Blocked by | DoD (short) |
|---|---|---|---|---|
| T1 | [Add the rooms and room_members tables](./t1-migration-rooms-tables.md) | migration | — | 0004 applies on a fresh db, 124 tests green |
| T2 | [Declare the room domain: types, capacity, repository interface](./t2-domain-room-types.md) | domain | — | typecheck + arch:check green |
| T3 | [Create a room and look up rooms over HTTP](./t3-create-and-look-up-rooms.md) | ports | T1, T2 | HTTP tests for AC-01, 02, 08, 09, 12 pass |
| T4 | [Join a room](./t4-join-a-room.md) | ports | T3 | HTTP tests for AC-03…06, 08, 09 pass |
| T5 | [Leave a room](./t5-leave-a-room.md) | ports | T3 | HTTP tests for AC-10, 11, 08, 09 pass |
| T6 | [Answer the same-room question on LobbyApi](./t6-same-room-question.md) | wiring | T4 | `sameRoom` test covers 5 cases of AC-13 |
| T7 | [Prove the invariants under concurrency and player deletion](./t7-invariant-tests.md) | tests | T4 | 100-round test 0 violations; AC-14 test passes |

## Risks / Hard rules

- **ADR-0001:** the room cap and the one-room rule are checked in one synchronous service call, with no `await`
  between the first read and the write. A comment at the check names the rule (sad §11). T4 and T3 must keep
  it; T7 is the guard.
- **One feature, one context:** nothing outside `src/lobby`, `migrations/0004_lobby_rooms.sql` and
  `test/lobby/room.test.ts`. `src/app.ts` already passes `db` to lobby and does not change.
- **124 existing tests stay untouched:** no edits to `test/lobby/player.test.ts`, `test/board/*`,
  `test/health.test.ts`, `test/scripts/*`, `test/helpers/app.ts`. Every task ends with them green.
- **Migrations are forward-only** (CLAUDE.md): once T1 is committed, `0004_lobby_rooms.sql` is frozen; a fix is
  a new `0005_lobby_*.sql`. There is no down file in this repo.
- **Errors:** `notFound` / `conflict` / `invalid` from `src/shared/errors.ts` only (sad §8); a SQLite constraint
  error on the normal path is a bug.
- **QG-2 test exception:** T6 calls `LobbyApi` in-process on the db `makeTestApp()` returns (sad §10 QG-2),
  the only departure from HTTP-only tests.
