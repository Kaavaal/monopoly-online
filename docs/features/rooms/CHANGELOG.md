# Rooms

## What

Players can gather in rooms before a game. A room holds up to 8 players and a player is in at most one room at a time.

1. Create a room, which seats the creator.
2. Join a room, leave a room.
3. List the rooms or look one up, with the member names and whether the room is full.
4. Lobby answers whether two players share a room, for trade offers to use.
5. Deleting a player frees their seat.
6. A read only MCP tool, `list_rooms` (plus `get_room`), shows the same data to an agent.

## Why

Trades only make sense between players of one game, so lobby needs to know who sits with whom. See the [PRD](PRD.md).
The cap and the one room rule are checked in one synchronous service call, with a unique membership row as the
storage backstop: [ADR-0001](adr/0001-check-room-rules-in-one-synchronous-call-with-a-unique-membership-row.md).

## How to use

```
curl -X POST localhost:8080/rooms -H 'content-type: application/json' -d '{"playerId":"<player id>"}'
```

Other routes: `GET /rooms`, `GET /rooms/:id`, `POST /rooms/:id/members` with `{"playerId": ...}`,
`DELETE /rooms/:id/members/:playerId` (204).

## Operational notes

1. Migration `0004_lobby_rooms.sql` adds the tables `rooms` and `room_members`. It only creates tables and touches no
   existing rows. It runs on start, nothing to do by hand.
2. Rollback: applied migrations are frozen, so there is no down file. Reverting the code leaves the two tables unused
   and harmless. To remove them, add a new migration that drops `room_members` and then `rooms`.
3. `room_members.player_id` is `UNIQUE` and cascades on player delete, so removing a player frees the seat.
4. The MCP server is a separate stdio process started from `.mcp.json`. It reads the HTTP API, so it needs the API
   running.

## Acceptance criteria delivered

AC-01 to AC-14 and AC-07b from the [PRD](PRD.md). AC-07b and AC-13 are covered by tests, the rest were also checked over
HTTP against a running server. Review: [review-2026-12-10-2.md](_review/review-2026-12-10-2.md), pass.
