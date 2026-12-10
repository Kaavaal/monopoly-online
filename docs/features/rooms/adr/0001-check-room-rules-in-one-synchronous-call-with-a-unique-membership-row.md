---
status: Accepted
owner: "Kaavaal"
reviewers: []
updated_at: "2026-11-19"
feature_size: S
stage: "04-05"
ticket: ""
---

# 0001 — Check the room cap and the one-room rule in one synchronous service call, with one membership row per player

- **Status:** Accepted
- **Date:** 2026-11-19
- **Deciders:** Kaavaal, with Claude during the architecture-design walk

## Context

A room holds at most 8 room members and a player is in at most one room at a time, and both rules must hold
when join and create requests arrive at the same moment (PRD AC-07, AC-07b, §6). The one-room rule is also a
promise to another context: trade offers count their limits per player on the assumption that a player is in
one room, and if lobby breaks it, trade offers are silently wrong and cannot detect it (trade-offers ADR-0004).
The backend is one Node.js process with one synchronous `node:sqlite` connection (sad.md §2), and ARCHITECTURE.md
already checks name uniqueness by looking up, throwing and then inserting with no await in between.

## Decision drivers

- PRD §6 NFR: 0 violations (no room with more than 8 room members, no player in two rooms) after an automated
  run of at least 100 rounds of simultaneous join and create attempts.
- sad.md §1 quality goal 1 (invariants under concurrency) and quality goal 2 (trade offers rely on the answer).
- sad.md §2: one process, one database file, one connection, every call synchronous; a SQLite constraint error
  is unexpected and becomes a 500.
- sad.md §2: one feature touches one context, so a change to `src/shared` is outside this feature.

## Considered options

1. **Check in the service, back the one-room rule with a unique membership row** — the service looks up the
   room, the player and the player's current room, refuses with `conflict`, then writes, all in one synchronous
   call; `room_members.player_id` is unique.
2. **Enforce both rules in the database** — the unique membership row plus a trigger that aborts the insert of a
   ninth room member; the service still checks first to give a readable refusal, and the room repository turns
   a constraint error into `conflict`, so nothing outside `lobby` changes.
3. **Wrap the check and the write in an explicit `BEGIN IMMEDIATE` transaction** — opened by the room
   repository on the `lobby` side, with no shared helper.

## Decision outcome

**Chosen:** option 1. With one synchronous connection, a call that does not await cannot be interleaved with
another request, so the check and the write act as one step; this is the pattern the repo already uses for name
uniqueness. The unique membership row makes the rule trade offers depend on hold in storage too, at no cost.
Option 2 would survive a future await, but it keeps the cap in two places, the service and a trigger, that
must agree, and it puts a game rule in SQL that the domain layer can no longer see. Option 3 protects only
against a second process writing the same file, which the constraints rule out. It does not help against an
await inside this process: on the one shared connection the second request would run inside the same
transaction.

## Consequences

**Positive**
- No change outside `lobby`, and no new shared helper.
- The one-room rule holds in storage even if a later code path forgets the check: a second membership row for a
  player fails.
- Refusals keep the existing kinds and messages; no constraint error reaches a client on the normal path.

**Negative**
- The cap of 8 has no backstop in storage. If a later change puts an await between the check and the write
  (an async driver, a call to another service), a ninth room member can get in without an error. The QG-1 test
  in `pnpm check` is the guard (sad.md §11).
- A second process writing the same database file would break both checks. This is outside today's
  constraints, and moving to it would mean revisiting this decision together with every other
  look-up-then-write in the repo.

**Neutral**
- Creating a room writes two rows (the room and its first membership row); the repository wraps them in one
  SQLite transaction for atomicity. That transaction is not the concurrency mechanism and needs no shared helper.
- Moving to option 2 later is one forward migration plus the error mapping; existing rows need no backfill.

## Links

- PRD: [PRD.md](../PRD.md) §6 NFR, AC-07, AC-07b, AC-13
- SAD: [sad.md](../sad.md) §4 (choice 2), §6 critical flow 1, §10 QG-1, §11
- Related: trade-offers ADR-0004 (keep a player in at most one room at a time) and ADR-0002 (exchange in one
  SQLite transaction), on branch `docs/trade-offers-spec`
