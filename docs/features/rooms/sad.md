---
status: Draft
owner: "Kaavaal"
reviewers: ["Tech Lead"]
updated_at: "2026-11-19"
feature_size: S
stage: "04-05"
ticket: ""
target_surfaces: [backend-service]
---

# Software Architecture Document — rooms

## 1. Introduction and goals

**Intent.** Players gather in a room of at most 8 for one game. A player creates a room and becomes its first
room member, others join and leave, and a player is in at most one room at a time. An empty room stays, and
there is no host. Lobby also answers the one question trade offers asks: are these two players in the same
room. The feature is a new slice of the existing `lobby` context, size S: create, join, leave, look up, nothing
on top ([PRD](./PRD.md) §1, §2).

**Top-3 quality goals (1-liners; full scenarios in §10):**

1. Invariants under concurrency: no room ever has more than 8 room members and no player is ever in two rooms,
   even when join and create requests arrive at the same moment.
2. Same-room answer for trade offers: lobby answers yes only when both players are room members of one room.
   Trade offers rely on this answer and cannot detect a wrong one (trade-offers ADR-0004).
3. Membership ends with the player: deleting a player is never refused, and the deletion frees their seat at
   once.

**Stakeholders.**

| Role | Interest | Sign-off owner? |
|---|---|---|
| player | creates or joins a room, looks up rooms and who is in them | No |
| room member | leaves their room, keeps a seat until they leave | No |
| trade-offers feature (`trades` context) | asks lobby whether two players are in the same room; relies on the one-room rule | No |
| Tech Lead (Kaavaal, also product owner) | approves this document and the ADR; owns the PRD open questions | Yes |

**Decision overrides.**
- C4 L2 draws contexts as containers inside the `backend-service` boundary — overridden by author, rationale:
  the trade-offers SAD uses the same notation, and the participants of §6 and of the later stages are the
  contexts, not the one process.

## 2. Constraints

**Technical.**
- Node.js ≥ 24.2 (`.nvmrc`: 24), TypeScript 6.0.3, ES modules.
- Fastify 5.12.7. Every route declares a JSON schema for params, body and response. Unknown body fields fail
  validation (`removeAdditional: false`).
- `node:sqlite` (`DatabaseSync`) with `PRAGMA foreign_keys = ON`: one process, one database file, one
  connection, every call synchronous.
- Schema changes are forward-only files `migrations/NNNN_<context>_<name>.sql`, applied once each by
  `src/shared/migrate.ts`. The next free number is `0004`.
- Hexagonal per bounded context, checked by dependency-cruiser 18.7.0 (`pnpm arch:check`). A context reaches
  another only through its `<Ctx>Api` from `module.ts`, handed over in `src/app.ts`.
- Tests run on vitest 5.0.5 and go through HTTP with `makeTestApp()`, which returns the app and its fresh
  in-memory database.
- What exists today: `lobby` has players (id, a name unique without regard to case, one of 8 tokens); deleting
  a player is not refused. `LobbyApi` has `players.exists` and `players.nameOf`, which `board` calls. There is
  no rooms table.

**Organisational.**
- No deadline. Trade offers are next in the order of work and are blocked on this feature (PRD §1).
- Size S (`.size`): 2–5 PRs, about a week, one migration.
- One feature touches one context: everything here is in `lobby`, plus the wiring in `src/app.ts` that is
  already there.
- The staged rooms migrations of trade-offers (`docs/features/trade-offers/migrations/*rooms*` on branch
  `docs/trade-offers-spec`) are a draft. This feature replaces them with its own migration.

**Conventions.**
- [CLAUDE.md](../../../CLAUDE.md) and [ARCHITECTURE.md](../../../ARCHITECTURE.md): the slice anatomy
  `domain/ → app/ → infra/ → module.ts`; `pnpm check` green before every commit; Conventional Commits with the
  context as scope.
- Errors leave domain and app code as `notFound`, `conflict` or `invalid` from `src/shared/errors.ts`. A state
  check belongs in the service: look up, throw, then write. A SQLite constraint error is unexpected (500).
- Ids are `randomUUID()` values created in the service; timestamps are ISO 8601 strings.

**Regulatory / external.**
- No regulation applies. Data classification is internal: rooms are game state of a trial game, no real money
  and no new personal data (PRD §6.1).
- Accepted in this version (PRD §3, §6.1): who sends a request is not proven, so anyone can move any player in
  or out of a room until the player secret of trade-offers ADR-0003 lands.
- Security review: N/A per PRD §6.1. There is no new permission boundary and no new personal data.

## 3. Context and scope

The monopoly-online backend runs the game. This feature lets a player create a room, join one, leave it and
see every room with its room members, and it tells trade offers whether two players share a room. The system
talks to nothing outside itself: there is no identity provider and no notification channel.

The trust boundary is the HTTP interface. Everything in a request is untrusted until checked: the room id and
the player id must be valid identifiers and must exist. Which player is acting is not checked in this version
(§2, accepted gap).

<!-- brownfield: docs/architecture-map.md is absent; the context comes from ARCHITECTURE.md and a direct read
of src/lobby, src/app.ts, src/shared and migrations/ at commit b2dd9c8. -->

**External systems (in / out):**

| Actor or system | Type | Interaction |
|---|---|---|
| player | Person | Creates a room, joins a room, looks up the rooms or one room |
| room member | Person | Leaves their room |
| SQLite database file | Datastore (in-process library, one file) | Holds the players, rooms and room membership; read and written synchronously |
| External systems | none | A deliberate choice for this version |

The `trades` context of trade-offers is inside the same system and asks lobby in-process; it is drawn in §5.

**C4 Context (L1):**

```mermaid
C4Context
    title Rooms — System Context

    Person(player, "player", "Registered in lobby with a unique name and a board token, in one room or in none")
    Person(member, "room member", "A player seated in one particular room right now")

    System(game, "monopoly-online backend", "One Node.js process that runs the game")
    SystemDb(sqlite, "SQLite database file", "Players, rooms and room membership")

    Rel(player, game, "Creates or joins a room, looks up rooms", "HTTP, JSON")
    Rel(member, game, "Leaves their room", "HTTP, JSON")
    Rel(game, sqlite, "Reads and writes", "node:sqlite, in-process")
```

## 4. Solution strategy

**Target surface(s) (the first decision — what's being built):** `[backend-service]`

Rooms are new HTTP/JSON routes in the existing Fastify process, plus one new method on `LobbyApi`. There is no
UI, worker or CLI in the repo and the PRD asks for none, so there is no UI-architecture decision and no new
deployable unit.

The branch also carries `mcp/server.ts`, a read-only developer tool that calls the HTTP API. It is not deployed.

**Top strategic choices (the seeds for ADRs):**

1. **Build rooms as a new slice of `lobby`** (inline, no ADR: ARCHITECTURE.md already lists rooms as owned by
   `lobby`, so there is no real alternative). Rooms need players and nothing else, and `lobby` uses no other
   context, so the context graph does not change.
2. **Check the room cap and the one-room rule in one synchronous service call, with one membership row per
   player** ([ADR-0001](./adr/0001-check-room-rules-in-one-synchronous-call-with-a-unique-membership-row.md)).
   The service looks up the room, the player and the player's current room, refuses if a rule is broken, and
   then writes. Nothing in between awaits, so a second request for the same room or player starts only after
   this one has finished. The membership table holds at most one row per player, so the storage itself refuses
   a second room. This serves quality goal 1.
3. **Store membership as its own `lobby` table, with a cascade from players** (inline: reworking it takes less
   than three days and no other context sees the tables). A room is a row in `rooms`; a room member is a row in
   `room_members` that names the room and the player. The player reference uses `ON DELETE CASCADE`, so deleting
   a player removes their membership in the same statement (AC-14, quality goal 3) and the player code does not
   change. The alternative, a nullable `room_id` on `players`, would change the players table.
4. **Answer the same-room question with `LobbyApi.rooms.sameRoom(a, b)`** (inline: an in-process interface that
   typecheck guards, cheap to change). The rule of AC-13 stays in lobby: the answer is no when either player is
   in no room or does not exist. If lobby returned each player's room instead, a caller comparing two empty
   answers would get "same room" for two players who are in no room. This serves quality goal 2.
5. **Keep the `rooms` table compatible with the staged bootstrap room** (inline). `rooms` has `id` and
   `created_at`, the columns the staged bootstrap insert of trade-offers writes. When the feature that ties
   title deeds to rooms adds the bootstrap room, it is an ordinary empty room any player can join. This closes
   PRD §8 question 1 on its default: rooms owns the shape of the rooms store.

Each tactical decision in later sections traces to one of these. A tactical decision that contradicts one is
listed in §11.

## 5. Building block view

Hexagonal per bounded context, as in the rest of the repo. Rooms follow the slice anatomy of ARCHITECTURE.md
inside `lobby`. The one declared surface, `backend-service`, is the existing Fastify process; the diagram
below shows the contexts inside it that this feature touches.

**Internal decomposition:**

```
src/lobby/
├── domain/room.ts                 room and room member types, the capacity of 8, validation,
│                                  repository interface
├── app/roomService.ts             use cases: create, join, leave, list, get, sameRoom
├── infra/sqlite/roomRepo.ts       repository on node:sqlite
├── infra/http/roomRoutes.ts       room routes with JSON schemas
└── module.ts                      builds roomRepo -> roomService -> routes; LobbyApi gains rooms.sameRoom
migrations/0004_lobby_rooms.sql    rooms and room_members
test/lobby/room.test.ts
```

The player files (`domain/player.ts`, `app/service.ts`, `infra/sqlite/playerRepo.ts`, `infra/http/routes.ts`)
do not change. The slice anatomy names one `app/service.ts` and one `infra/http/routes.ts` per context; in
`lobby` both already hold players, so the second entity takes entity-prefixed names (`roomService.ts`,
`roomRoutes.ts`), the way `domain/` and `infra/sqlite/` are already named per entity. The room service takes the player repository of the same context to check that a player exists
(AC-09).

**Storage (indicative; the data-model stage fixes columns and indexes):**

- `rooms`: `id`, `created_at`. Nothing deletes a room in this version (PRD §3).
- `room_members`: `room_id` referencing `rooms`, `player_id` referencing `players` with `ON DELETE CASCADE`,
  `joined_at`. `player_id` is unique: one row per player (ADR-0001).
- Creating a room writes the room and its first membership row in one SQLite transaction inside the
  repository, so a failure cannot leave a room without the player who created it.

**What lobby offers other contexts.**

```ts
export interface LobbyApi {
  players: { exists(id: string): boolean; nameOf(id: string): string | undefined };
  rooms: { sameRoom(a: string, b: string): boolean };
}
```

Of the three requirements trade-offers SAD §5 puts on lobby, this feature meets two: whether two players are in
the same room (`rooms.sameRoom`, with `players.exists` already in place) and the one-room rule (ADR-0001). The
third, the player a player secret belongs to, stays a separate prerequisite (PRD §3). `board` is unchanged and
not drawn.

**C4 Container (L2):**

```mermaid
C4Container
    title Rooms — Containers

    Person(player, "player")
    Person(member, "room member")

    Container_Boundary(game, "monopoly-online backend (backend-service), one Node.js process") {
        Container(lobby, "lobby context", "TypeScript, Fastify routes", "Players and rooms. Changed: create, join, leave and look up rooms, answer the same-room question")
        Container(trades, "trades context", "TypeScript", "Planned by trade-offers. Asks lobby whether two players are in the same room")
    }

    ContainerDb(sqlite, "SQLite database file", "node:sqlite", "One file, each context owns its tables")

    Rel(player, lobby, "Creates or joins a room, looks up rooms", "HTTP, JSON")
    Rel(member, lobby, "Leaves their room", "HTTP, JSON")
    Rel(trades, lobby, "Are these two players in the same room", "LobbyApi, in-process")
    Rel(lobby, sqlite, "Reads and writes players, rooms and room members", "SQL")
```

## 6. Runtime view

One flow is drawn: joining a room. It carries every invariant of quality goal 1 and most refusals. The other
flows are one synchronous call each, so a table is enough; the last one maps acceptance criteria to flows.

### Critical flow 1: join a room

PRD AC-03 to AC-07b, AC-08, AC-09.

```mermaid
sequenceDiagram
    actor player
    participant lobby as lobby context
    participant sqlite as SQLite database file

    player->>lobby: join a room on behalf of a player
    alt the room id or the player id is not a valid identifier
        lobby-->>player: refused, names the identifier that is not valid
    else both identifiers are valid
        lobby->>sqlite: load the room, the player and the room the player is in
        sqlite-->>lobby: rows or none
        alt no such room or no such player
            lobby-->>player: refused, the room or the player does not exist
        else the player is already a room member of this room
            lobby-->>player: refused, the player is already in that room
        else the player is a room member of another room
            lobby-->>player: refused, leave the current room first
        else the room is a full room
            lobby-->>player: refused, a room holds at most 8 room members
        else every check passed
            lobby->>sqlite: write the membership row
            lobby->>sqlite: read the room with its room members by name
            sqlite-->>lobby: the room
            lobby-->>player: the room with all its room members and whether it is full
        end
    end
    Note over lobby,sqlite: nothing awaits between the first read and the write (ADR-0001)
```

The first refusal ends the flow and nothing is written. Because nothing awaits between the first read and the
write, of two players joining a room with 7 room members the second one takes the "full room" branch (AC-07),
and a player who joins two rooms at once takes the "another room" branch on the second attempt (AC-07b). The
order of the refusals when several apply is indicative; the contract stage fixes it.

### Other flows

The HTTP calls answer 404 for an unknown room or player, and 400 for an id that is not valid.

| Flow | Call | What happens |
|---|---|---|
| Create | `POST /rooms` | Player already in a room: refused. Otherwise the room and its first room member are written in one transaction. |
| Leave | `DELETE /rooms/:id/members/:playerId` | Player not in this room: refused. Otherwise the membership row is deleted and the room stays. |
| Look up | `GET /rooms`, `GET /rooms/:id` | Rooms with their room members by name and whether each is full. |
| Same room | `LobbyApi.rooms.sameRoom` | Compares the room ids of two players; no room means no. Never refuses. |
| Delete a seated player | `DELETE /players/:id` | The player's membership row goes with them (`ON DELETE CASCADE`). |

### Coverage: acceptance criteria to flows

| Story | AC | Flow |
|---|---|---|
| US-01 | AC-01, AC-02 | Create |
| US-02 | AC-03, AC-04, AC-05, AC-06, AC-07 | Join |
| US-02 | AC-07b | Join, Create |
| US-02 | AC-08 | Join, Create, Leave, Look up |
| US-02, US-03 | AC-09 | Join, Create, Leave, Look up |
| US-03 | AC-10, AC-11 | Leave |
| US-04 | AC-12 | Look up |
| US-05 | AC-13 | Same room |
| US-06 | AC-14 | Delete a seated player |

## 7. Deployment view

<!-- N/A: feature reuses existing deployment unit, no replica/scaling/monitoring change -->

The same Node.js process and SQLite file. The only deployment step is the new migration
`0004_lobby_rooms.sql`, applied by the existing `pnpm migrate`. Nothing is monitored. After each trial game two
queries are run by hand on the stored data (PRD §7):

- invariant check: rooms with more than 8 membership rows and players with more than one membership row;
  the target is 0 of each. The second can only be 0 while `player_id` is unique, and the query confirms it. The
  first is the only check of the cap in stored data, since the cap has no backstop in storage (ADR-0001)
- empty-room count: rooms with no membership row, the input to PRD §8 question 2

## 8. Crosscutting concepts

| Concept | Convention | Where defined |
|---|---|---|
| Error handling | Refusals leave the service as the three existing kinds. `conflict`: already in a room on create (AC-02), full room (AC-04), in another room (AC-05), already in this room (AC-06), not a room member on leave (AC-11). `invalid`: an identifier that is not valid, caught by the route schema (AC-08). `notFound`: no such room or player (AC-09). | ARCHITECTURE.md, here |
| Concurrency | Check, then write, with no await in between; one membership row per player in storage | ADR-0001 |
| Referential integrity | Inside `lobby` only: `room_members` references `rooms` and `players`; the player reference cascades on delete. No other context holds a foreign key into these tables | here, data-model stage |
| Cross-context access | Other contexts read rooms only through `LobbyApi.rooms.sameRoom` | ARCHITECTURE.md, §5 |
| ID strategy | `randomUUID()` in the service; `created_at` and `joined_at` as ISO 8601 strings | CLAUDE.md, ARCHITECTURE.md |
| Authentication | None. The acting player is not proven until the player secret lands | PRD §3, §6.1 |
| Logging / observability | Unchanged: the Fastify logger, off in tests | `src/app.ts` |
| Internationalisation | N/A: messages in English | — |

## 9. Architecture decisions

| # | Title | Status | Section |
|---|---|---|---|
| 0001 | Check the room cap and the one-room rule in one synchronous service call, with one membership row per player | Accepted | §4 |

ADR files live under `docs/features/rooms/adr/NNNN-<title>.md`.

The other choices of §4 stayed inline: each scored at most one of the three blast-radius criteria. The rule
that a player is in at most one room comes from trade-offers ADR-0004; this feature enforces it and does not
decide it again.

## 10. Quality requirements

**QG-1. Invariants under concurrency**
- **When:** an automated run of at least 100 rounds of simultaneous join and create attempts (AC-07, AC-07b).
- **Then:** 0 violations: no room with more than 8 room members, no player in two rooms.
- **How verify:** an HTTP test through `makeTestApp()` in `pnpm check`. Each round sends its join and create
  requests together (`Promise.all` over `app.inject`): 2 players for a room with 7 room members, and one player
  joining two rooms or joining one and creating another. After the run a query on the test database checks
  that no room has more than 8 membership rows and no player has more than one. In one process "simultaneous"
  means requests in flight together on the event loop; a second process on the same file is outside the
  constraints of §2. In stored data the same invariants are checked by hand after each trial game with the
  query of §7 (PRD §7, KPI 2).

**QG-2. Same-room answer for trade offers**
- **When:** trade offers asks whether two players are in the same room (AC-13).
- **Then:** the answer is yes only when both are room members of one room; it is no when either of them is in
  no room, they are in different rooms, or either player does not exist.
- **How verify:** a test that seats players through HTTP on `makeTestApp()`, builds the lobby module on the same
  database and calls `api.rooms.sameRoom` for each case: same room, different rooms, one in no room, both in no
  room, one unknown id. This departs from the CLAUDE.md rule that tests go through HTTP: `LobbyApi` is an
  in-process interface with no route, so the players are seated through HTTP and only the question itself is
  asked on the module, built on the database `makeTestApp()` returns.

**QG-3. Membership ends with the player**
- **When:** a room member of a full room is deleted (AC-14).
- **Then:** the deletion is not refused, the player is no longer a room member, the room has a free seat another
  player can take, and a room left with no room members stays as an empty room.
- **How verify:** an HTTP test: fill a room with 8 players, delete one, look the room up (7 room members, not
  full), join with another player. A second case deletes the only room member and finds an empty room.

## 11. Risks and technical debt

| Risk / debt | Severity | Mitigation | Owner |
|---|---|---|---|
| Anyone can seat or unseat any player: who sends a request is not proven (PRD §6.1 abuse cases) | Medium | Accepted until the player secret of trade-offers ADR-0003; room members can leave or rejoin, the room stays | Kaavaal |
| The cap of 8 has no backstop in storage: an await added later between the check and the write would let a ninth room member in without an error | Medium | ADR-0001; the QG-1 test runs in `pnpm check` and the §7 invariant query after each trial game; a comment at the check names the rule. The one-room rule keeps its backstop, the unique membership row | Kaavaal |
| Empty rooms pile up through create-and-leave loops | Low | Count after each trial game (PRD §7); cleanup is PRD §8 question 2, owner Kaavaal, due after the first two trial games | Kaavaal |
| Staged migration numbers clash: the `game-migrations` draft of trade-offers already uses `0004_lobby_rooms` and `0005_lobby_bootstrap_room` | Low | This feature takes `0004_lobby_rooms`; trade-offers renumbers its staged files when it promotes them | Kaavaal |
| When title deeds move to a bootstrap room, their owners are in no room, so an owner may not be a room member of their title deed's room | Low | Owned by the feature that ties title deeds to rooms (PRD §3); the `rooms` shape stays compatible with its insert (§4, choice 5) | Kaavaal |

**Accepted debt (acceptable in v1, plan to fix later):**
- No cleanup of empty rooms; nothing deletes a room.
- The list of rooms is not paginated; trial games have a handful of rooms.
- Leaving deletes the membership row, so there is no history of who sat where.

## 12. Glossary

| Term | Meaning |
|---|---|
| empty room | A room with no room members; it still exists and any player can join it. Not a deleted room: nothing deletes a room in this version |
| full room | A room with 8 room members, the most a room can hold; nobody can join it until a member leaves. Not a started game |
| player | Someone registered in lobby with a unique name and a board token, who can be in a room or in none. Not a room member |
| room | The group of players who play one game together on one board; trade offers are possible only between players of the same room. Not a game |
| room member | A player who is in a room right now: they created or joined it and have not left it since |
| membership row | The `room_members` row that makes a player a room member of one room; at most one per player (ADR-0001) |
| same-room question | `LobbyApi.rooms.sameRoom(a, b)`: yes only when both players are room members of one room (AC-13) |
| bootstrap room | The room the title deeds that exist before rooms are moved into, added by a later feature; an ordinary empty room |
| player secret | The credential of trade-offers ADR-0003 that will prove which player is acting; not part of this feature |
