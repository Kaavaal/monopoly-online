---
status: Draft
owner: "Kaavaal"
updated_at: "2026-12-10"
feature_size: "S"
---

# Test plan: deed release

Deleting a player frees their deeds; deeds already pointing at a deleted owner are freed by a migration.

## Levels

Every AC is covered at the integration level. No unit, contract, e2e or load rows: the behaviour is a cross-context write with no pure rule to isolate.

| Level | Scope | Strategy |
|---|---|---|
| Integration (HTTP) | Delete player, buy deed, list deeds across the lobby and board contexts. | `makeTestApp()`: the real app on a fresh in-memory SQLite per test, driven over HTTP. |
| Integration (migration runner) | The new migration applied to a database already holding old data. | Run `migrate()` on a fresh in-memory SQLite: first up to the last applied migration, seed rows, then run the rest. |

## AC coverage

| AC | Test name | Level | Expected outcome |
|---|---|---|---|
| AC-01 | deleting a player frees all their deeds | integration (HTTP) | deletion succeeds, every deed is still on the board and unowned, none is listed under the deleted player |
| AC-02 | deleting a player leaves other deeds alone | integration (HTTP) | the other player's deed keeps its owner, the unowned deed stays unowned |
| AC-03 | a released deed can be bought by another player | integration (HTTP) | after the deletion, the other player buys the deed and owns it |
| AC-04 | migration frees deeds of already deleted owners | integration (migration runner) | deeds with a dead owner become unowned, deeds with a living owner and unowned deeds are unchanged, the deed count is the same as before |
| AC-05 | deleting an unknown player is refused | integration (HTTP) | the system says there is no such player, no deed changes |

## Edge cases / error paths

- AC-05 has its own row above, with a deed owned by a living player present to prove nothing changes → expected: that deed keeps its owner
- player without deeds is deleted → expected: deletion succeeds, other deeds untouched
- delete the same player twice → expected: second call says there is no such player, deeds stay unowned

## Test data

- Seed strategy: players and deeds created through the HTTP API with the existing test helpers; AC-04 seeds rows with plain SQL, since the dead owner cannot be produced through the API after this feature.
- Integration dependency: real in-memory SQLite, no mocked store.
- Cleanup boundary: per test, a new database each time.

## NFR validation (load)

<!-- N/A: no numeric NFR to load-test. -->

## CI placement

- On every PR: all of the above, they are fast and run inside `pnpm test`.
