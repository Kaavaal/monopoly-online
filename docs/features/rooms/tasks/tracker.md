# Tracker — rooms

> Status of every task in the epic. `implement-tasks` updates `done` as it commits each task.
> States: `todo` · `in_progress` · `blocked` · `review` · `done`.

| # | Task | Layer | Owner | Estimate | Blocked by | Status |
|---|---|---|---|---|---|---|
| T1 | Add the rooms and room_members tables | migration | Kaavaal | S | — | todo |
| T2 | Declare the room domain: types, capacity, repository interface | domain | Kaavaal | S | — | todo |
| T3 | Create a room and look up rooms over HTTP | ports | Kaavaal | M | T1, T2 | todo |
| T4 | Join a room | ports | Kaavaal | M | T3 | todo |
| T5 | Leave a room | ports | Kaavaal | S | T3 | todo |
| T6 | Answer the same-room question on LobbyApi | wiring | Kaavaal | S | T4 | todo |
| T7 | Prove the invariants under concurrency and player deletion | tests | Kaavaal | M | T4 | todo |

**Total:** 7 tasks, ~3 person-days (S = 2h, M = half-day).
