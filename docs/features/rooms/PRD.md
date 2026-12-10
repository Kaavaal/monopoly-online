---
status: Draft
owner: "Kaavaal"
reviewers: ["Tech Lead", "Security Lead"]
updated_at: "2026-11-19"
feature_size: "S"
stage: "03"
ticket: ""
---

# PRD — rooms

> **Inputs (required):** [idea-brief](./idea-brief.md) · [CONTEXT](./CONTEXT.md)
> **Reference module:** `src/lobby` — players (id, unique name, token), the three kinds of refusal (does not
> exist / conflicts with the current state / input not valid), the lobby api board already calls.
> **External context channels used:** trade-offers on branch `docs/trade-offers-spec`: `PRD.md` §1,
> `adr/0004-one-room-per-player.md`, `sad.md` §5.

## 1. Context

The product has players and title deeds but no notion of who plays with whom: every player is shared by the
whole product, so nothing can be limited to "the players at this table". This blocks players gathering for a
trial game and, first of all, trade offers, whose PRD allows an offer only between two players of the same room
and counts its limits per player on the assumption that a player is in at most one room at a time.

There is no incident or deadline. Trade offers are next in the order of work and are blocked on this feature;
turns, rent and money accounts will need the same grouping later.

The committed approach is Approach A from the idea brief, "Create, Join, Leave" (§13): a room holds at most 8
players; a player creates a room and becomes its first room member, others join and leave; a player is in at
most one room at a time and joining elsewhere is refused until they leave; an empty room stays; there is no
host. Lobby also answers the one question trade offers asks: are these two players in the same room. The cap
and the one-room rule hold under simultaneous requests: that is a requirement, not a detail.

Traceability:

- Reference module `src/lobby`: a player has an id, a unique name and one of 8 tokens; deleting a player is not
  refused today. Lobby already tells board whether a player exists and what their name is; rooms add the
  same-room question next to it.
- trade-offers SAD §5 lists three requirements on lobby: the player a player secret belongs to, whether a player
  exists and whether two players are in the same room, and the one-room rule (ADR-0004). This feature meets the
  last two; the player secret stays a separate prerequisite (§3).
- trade-offers ADR-0004, negative consequences: if lobby lets a player into a second room, the per-player limit,
  offer lists and balance are silently wrong and trade offers cannot detect it.
- Closed from idea brief §15: a deleted player stops being a room member the moment they are deleted, and
  deleting a seated player is not refused (CONTEXT.md, invariants).

## 2. Goals

- Players gather in a room of at most 8 for one game, and a player is never seated in two rooms at once, even
  when requests arrive at the same moment.
- Trade offers can rely on lobby to tell whether two players share a room, so offers follow the real-table rule.
- The feature stays size S: create, join, leave, look up, nothing on top.

## 3. Non-goals

- Proving who sends a request (trade-offers ADR-0003 player secret): a separate prerequisite; until it lands,
  anyone can move any player in or out of a room.
- A host, invite codes, private rooms, room names or settings: none pays off before the product has a client
  and live players (idea brief §6).
- Starting a game, locking a room, turns, a board per room, tying title deeds to a room and the bootstrap room:
  owned by later features and by trade-offers' staged storage changes.
- One token per room and moving a player between rooms in one step: Approach C is parked, and an automatic move
  could silently pull a player out of a table mid-game.
- Removing rooms: an empty room stays; cleanup is an open question (§8).

## 4. User stories

### US-01: Create a room

**As a** player
**I want** to create a room
**So that** other players have a table to gather at for one game

### US-02: Join a room

**As a** player
**I want** to join a room that is not a full room
**So that** I play together with its room members

### US-03: Leave a room

**As a** room member
**I want** to leave my room
**So that** I can join or create another one

### US-04: See rooms and who is in them

**As a** player
**I want** to see every room with its room members
**So that** I can pick a room to join without an invite code

### US-05: Trade only with my room

**As a** player
**I want** trade offers to know whether another player is in my room
**So that** offers are only made between players at the same table

### US-06: Free the seat of a deleted player

**As a** room member
**I want** a deleted player to stop taking a seat in my room
**So that** the room can still fill up to 8 players

## 5. Acceptance criteria

### AC-01 (US-01) — happy

**Given** a player who is not a room member of any room
**When** the player creates a room
**Then** the system records a new room whose only room member is that player and shows the room to the player

### AC-02 (US-01) — domain invariant

**Given** a player who is already a room member of a room
**When** the player tries to create another room
**Then** the system refuses, tells the player that a player can be in only one room at a time and must leave
their room first, and no room is created

### AC-03 (US-02) — happy

**Given** a player who is in no room and a room with fewer than 8 room members, possibly an empty room
**When** the player joins that room
**Then** the system records the player as a room member of it and shows the room with all its room members

### AC-04 (US-02) — domain invariant

**Given** a full room
**When** a player tries to join it
**Then** the system refuses and tells the player that a room holds at most 8 room members; the room is unchanged

### AC-05 (US-02) — domain invariant

**Given** a player who is a room member of one room
**When** the player tries to join a different room
**Then** the system refuses and tells the player to leave their current room first; they stay in their room

### AC-06 (US-02) — domain invariant

**Given** a player who is a room member of a room
**When** the player tries to join the same room again
**Then** the system refuses and tells the player they are already in that room; they are counted once

### AC-07 (US-02) — domain invariant, concurrent

**Given** a room with 7 room members and two players who are in no room
**When** both players try to join that room at the same moment
**Then** exactly one of them becomes a room member and the other is refused because the room is full; the room
never has more than 8 room members

### AC-07b (US-02) — domain invariant, concurrent

**Given** a player who is in no room and two rooms that are not full
**When** the player tries to join both rooms at the same moment, or to join one and create another
**Then** at most one of the attempts succeeds and the player is a room member of at most one room

### AC-08 (US-02) — error

**Given** a player
**When** the player names a room or a player by something that is not a valid identifier
**Then** the system refuses and tells the player which identifier is not valid; nothing changes

### AC-09 (US-02, US-03) — error

**Given** no room or no player with the named identifier exists
**When** someone tries to join, leave or look up that room on behalf of that player
**Then** the system refuses and tells them that the room or the player does not exist; nothing changes

### AC-10 (US-03) — happy

**Given** a room member of a room
**When** the room member leaves the room
**Then** the system no longer counts them as a room member, the room stays, and a room left with no room members
stays as an empty room that any player can join

### AC-11 (US-03) — authorization

**Given** a player who is not a room member of a room
**When** someone tries to make that player leave that room
**Then** the system refuses and tells them the player is not a room member of that room; the room's members are
unchanged

### AC-12 (US-04) — happy

**Given** some rooms exist, including empty rooms and full rooms
**When** a player looks up the rooms, or one room
**Then** the system shows each room with its room members by name and whether it is full

### AC-13 (US-05) — cross-context

**Given** two players
**When** trade offers asks lobby whether they are in the same room
**Then** the answer is yes only when both are room members of one room; it is no when either of them is in no
room, they are in different rooms, or either player does not exist

### AC-14 (US-06) — domain invariant

**Given** a room member of a full room
**When** that player is deleted
**Then** the deletion is not refused, the player is no longer a room member, the room has a free seat another
player can take, and a room left with no room members stays as an empty room

## 6. Non-functional requirements

| Aspect | Target | Measurement |
|---|---|---|
| Cap and one-room rule under concurrency | 0 violations: no room with more than 8 room members, no player in two rooms | invariant check after an automated run of at least 100 rounds of simultaneous join and create attempts (AC-07, AC-07b) |

## 6.1 Security / privacy

- **Data classification:** internal. Rooms are game state of a trial game; no real money or real identity is
  involved.
- **Personal data touched:** none new. Room membership links an existing player, whose name is already stored
  and shown, to a room.
- **AuthZ/AuthN impact:** no new permission check. The only rule is membership: only a room member can be made to
  leave a room (AC-11). Who is acting is not proven until the player secret lands (§3).
- **Abuse cases:**
  - seating other players to block a room: anyone can fill a room with players who did not ask for it; accepted
    as a known gap until the player secret, the room members can leave
  - pulling a player out of their room mid-game: same gap, same owner; the player can rejoin, the room stays
  - piling up empty rooms by create-and-leave loops: no limit in this version; bounded by the cleanup question
    (§8) and visible in the empty-room KPI (§7)
  - reading who sits where: every room and its members are visible to everyone by design, there are no private
    rooms (§3)
- **Security review:** N/A — no new permission boundary and no new personal data; the identity gap is owned by
  the player-secret prerequisite.

## 7. Metrics / KPIs

- **Requirements on lobby from trade-offers SAD §5 that lobby meets** — baseline: 0 of 3, target: 2 of 3 (the
  same-room question and the one-room rule) when this feature is merged.
- **Invariant violations: a room above 8 room members or a player in two rooms** — baseline: n/a, target: 0 in
  every automated run and in stored data checked after each trial game.
- **Trial games that start from a room** — baseline: 0, target: every trial game, at least 2 per quarter
  (16 players, idea brief §11), from the first quarter after merge.
- **Empty rooms in stored data** — baseline: 0, target: measured, counted after each trial game; the count is the
  input to the cleanup question (§8).

## 8. Open questions

- [ ] Which feature owns the shape of the rooms store, and is the bootstrap room of trade-offers' staged storage
  changes an ordinary empty room? Default now: rooms owns the shape; the bootstrap room is an ordinary empty room
  any player can join. — owner: Kaavaal, due: before /plugin:architecture-design rooms
- [ ] Are empty rooms ever cleaned up, and by what rule? Default now: never. — owner: Kaavaal, due: after the
  first two trial games
