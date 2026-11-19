---
status: Living
updated_at: "2026-11-19"
---

# Domain Context — rooms

## Glossary

- empty room — a room with no room members; it still exists and any player can join it. NOT a deleted room (a room is not removed when its last member leaves; nothing deletes a room in this version).
- full room — a room with 8 room members, the most a room can hold; nobody can join it until a member leaves. NOT a started game (being full says nothing about whether a game is under way, and a room with fewer members can play too).
- player — someone registered in lobby with a unique name and a board token, who can be in a room or in none. NOT room member (a room member is a player seated in one particular room right now).
- room — the group of players who play one game together on one board; trade offers are possible only between players of the same room. NOT game (a game is one play-through with a start and an end; a room is the players it is played by).
- room member — a player who is in a room right now: they created or joined it and have not left it since. NOT player (a player exists in lobby with or without a room; a room member is a player seated in one particular room).

## Invariants

- A room never has more than 8 room members.
- A player is never a room member of more than one room at a time.
- A deleted player is never a room member: their membership ends the moment the player is deleted.
