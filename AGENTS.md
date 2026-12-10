# AGENTS.md

Conventions are in [CLAUDE.md](CLAUDE.md), layers in [ARCHITECTURE.md](ARCHITECTURE.md).

## Review guidelines

Report P0 and P1 only, each with `file:line` and a way to trigger it.

P0, do not merge:

- An applied migration is edited, renamed or deleted. `migrate()` skips a file by name, so an edit never reaches
  an existing database and a renamed file runs again.
- A migration drops or rewrites rows that players already have.
- Writes that must land together (money leaves one player and reaches another, a deed changes owner for cash)
  are not in one transaction.
- A value from the request is put into SQL as text.
- A secret, a `.env` or a `.db` file is committed.

P1, fix before merge:

- An `await` between a duplicate check and its insert. The check is safe only while both run synchronously.
- A constraint error can reach the client as 500 because the service did not look first.
- Two migrations share a number. The names differ, so git merges them without a conflict.
- Money or rent can go negative or fractional.
- A layer or context rule that `pnpm arch:check` cannot see is broken (ARCHITECTURE.md names them).
- A test is deleted or weakened, or new behaviour has none.

Not a finding: missing login or player identity (known), style, commit history.
