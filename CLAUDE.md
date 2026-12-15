# CLAUDE.md - monopoly-online

**Owner:** Kaavaal. Changes to this file go through a pull request.

## Purpose

Online Monopoly backend: players, rooms, title deeds, bank accounts and dice turns over HTTP. A move saves its
dice roll and the Go salary together, and a deed changes owner for cash, so a wrong write loses a player's money.

## Stack

- Node >=24.2, TypeScript, Fastify 5, `node:sqlite` (synchronous, one file), Vitest, pnpm.
- Hexagonal per bounded context: `lobby`, `board`, `bank`, `turns`. Read [ARCHITECTURE.md](ARCHITECTURE.md)
  before adding or moving files: it holds the context map, the dependency rule and the slice anatomy.
- Entry points: `src/app.ts` (wiring), `src/index.ts` (server), `mcp/server.ts` (MCP server over the same API).

## Critical rules

1. **Schema changes go in a new file** `migrations/NNNN_<context>_<name>.sql`, next free number. Applied
   migrations are frozen: never edit, rename or delete one, fix forward with a new one.
2. **Money and rent are whole numbers, never negative.** Validate with `Number.isInteger` and throw `invalid`.
3. **Writes that must land together go in one transaction** (money leaves one player and reaches another, a
   deed changes owner for cash).
4. **One feature touches one context.** Another context is reached through its `<Ctx>Api` from `module.ts`,
   passed in by `src/app.ts`.
5. Errors leave domain and app code as `notFound` / `conflict` / `invalid` from `src/shared/errors.ts`.
6. Every route declares a JSON schema for params, body and response.
7. Relative imports end in `.js` (`import { openDb } from '../shared/db.js'`); type-only imports use
   `import type`.
8. Tests go through HTTP with `makeTestApp()` from `test/helpers/app.ts` (fresh in-memory db per call).
9. An agent's `tools` change together with its line in `EXPECTED_TOOLS` (`evals/lint.py`). How the agents
   behave is checked by `evals/promptfooconfig.yaml`; it runs the agents and costs tokens.
10. pnpm only; add dependencies with `pnpm add -E` so versions stay exact.

## Related

- `.claude/agents/` holds the project's subagents; `migration-writer` writes migrations.
- `evals/` checks the agents; `mcp/` is the MCP server; `docs/` holds the changelog and feature notes.
- In a new worktree run `scripts/worktree-env.sh` before anything else (own port, own database, dependencies).

## Do not

- Do not edit an applied migration, whatever the reason.
- Do not put a request value into SQL as text; use prepared statements with parameters.
- Do not `await` between a duplicate check and its insert: the check is safe only while both run synchronously.
- Do not commit `.env`, a `.db` file or any key.
- Do not skip or weaken a test to get `pnpm check` green.
- Do not add a dependency between contexts that `pnpm arch:check` would flag: move the code, keep the rule.

## Done gate

`pnpm check` (typecheck, tests, arch rules) is green before every commit. A red `arch:check` means the code
is in the wrong layer or context.

## Git

- Branch off `main` per change, named `<type>/<short-name>` (`feat/trade-offers`, `fix/rent-rounding`).
- Commits: Conventional Commits with the context as scope, e.g. `feat(lobby): create player`. Types `feat`,
  `fix`, `refactor`, `test`, `docs`, `chore`; repo-wide changes go without a scope.
- One commit, one logical change. A test goes in the commit of the code it covers.
- Read `git diff --staged` before each commit.

## Pull requests

- GitHub, plain `gh`: `gh pr create --draft --base main`. One pull request, one change.
- Title: like a commit subject, e.g. `fix(board): reject negative rent`.
- Body: fill in `.github/pull_request_template.md` from `git diff origin/main...HEAD`. Short and plain; under
  Checks only what was actually run.
- Last line: `Closes #N`. Find the issue with `gh issue list`; if there is none, ask.
- A person reads the diff, marks it ready and merges.

## LOG.md

After every commit on a `feature-1/*` or `feature-2/*` branch, append one row to `LOG.md`:

| Column | Value |
| --- | --- |
| date | `date -u +%FT%TZ` |
| branch | current branch |
| sha | `git rev-parse --short HEAD` |
| description | the commit subject, shortened |
| metric | `N tests passing` from the last `pnpm test`, plus `M min` since the feature's first prompt when known |

Commit the rows as `chore(log): <what>`. That commit gets no row of its own.

## For reviews only

@AGENTS.md
