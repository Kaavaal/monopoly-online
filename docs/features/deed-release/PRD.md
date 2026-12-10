---
status: Draft
owner: "Kaavaal"
updated_at: "2026-12-10"
feature_size: "S"
---

# PRD: deed release

## 1. Context

A title deed stores the id of its owner. When that player is deleted, the deed keeps the dead id: it still
counts as bought, it is listed under a player nobody can find, and its owner has no name. `board-property.md`
left this out of scope. A player's room seat and bank account already go away with the player.

## 2. Goals

- When a player is deleted, their deeds become unowned and another player can get them.

## 3. Non-goals

- Paying anything back for the deeds.
- Deleting the deeds themselves.
- Auctions, or handing the deeds to another player.

## 4. User stories

### US-01: Free the deeds of a deleted player

**As a** player
**I want** the deeds of a deleted player to become unowned
**So that** they can be bought again

## 5. Acceptance criteria

### AC-01 (US-01): happy

**Given** a player who owns several deeds
**When** the player is deleted
**Then** the deletion succeeds, every one of those deeds stays on the board unowned, and no deed is listed under
the deleted player

### AC-02 (US-01): domain invariant

**Given** two players who each own a deed, and an unowned deed
**When** one of the players is deleted
**Then** the other player's deed keeps its owner and the unowned deed stays unowned

### AC-03 (US-01): happy

**Given** a deed released by a deletion
**When** it is given to another player
**Then** that player owns it

### AC-04 (US-01): stored data

**Given** a database with deeds whose owner was deleted before this feature, deeds with a living owner and unowned
deeds
**When** the new version starts on it
**Then** the first become unowned, the others do not change, and no deed is lost

### AC-05 (US-01): error

**Given** no player with the given id
**When** someone deletes that player
**Then** the system says there is no such player and no deed changes

## 6. Non-functional requirements

None with a number.
