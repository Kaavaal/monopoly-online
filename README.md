# monopoly-online

Backend for an online Monopoly game. Node 24, TypeScript, Fastify 5 and SQLite through the built-in
`node:sqlite`, so it runs with no database server or Docker.

The code is split into four bounded contexts (`lobby`, `board`, `bank`, `turns`), each laid out as a small
hexagon. `lobby` has players and rooms, `board` has properties and the 40-space ring, `bank` has accounts and
`turns` has dice rolls. See [ARCHITECTURE.md](ARCHITECTURE.md) for the rules.

## Rolling the dice

- `POST /rolls` with `{ "playerId" }` rolls two dice and moves the player on the board (a new player stands on
  Go, space 0). Passing or landing on Go pays 200. Returns 201 with the roll (`dice`, `from`, `to`, `salary`).
  The roll and its salary are saved together or not at all.
- `GET /accounts/:playerId` returns `{ playerId, balance }`; every player starts with 1500.

An unknown player is 404 on both. Turn order, rent and doubles are not implemented yet.

## Run

```bash
pnpm install
pnpm migrate      # creates monopoly.db and applies migrations/
pnpm dev          # http://localhost:8080/health
```

`DB_PATH` and `PORT` override the defaults (`monopoly.db`, `8080`). `pnpm dev` and `pnpm start` apply pending
migrations on boot as well.

`pnpm dev` and `pnpm start` also read `PORT` and `DB_PATH` from `.env` when it exists (`cp .env.example .env`), `pnpm migrate`
reads `DB_PATH` from it.

In a new git worktree run `scripts/worktree-env.sh` first: it writes a free `PORT` and a separate `DB_PATH` to that
worktree's `.env` and installs dependencies.

## Scripts

| Script            | What it does                                              |
| ----------------- | --------------------------------------------------------- |
| `pnpm dev`        | Start with reload on change (`tsx watch`)                 |
| `pnpm start`      | Start once                                                |
| `pnpm migrate`    | Apply pending migrations to `DB_PATH`                     |
| `pnpm typecheck`  | `tsc --noEmit`                                            |
| `pnpm test`       | Vitest, each test on a fresh in-memory database           |
| `pnpm arch:check` | Layering and context boundaries (dependency-cruiser)      |
| `pnpm check`      | All three checks above; the gate before every commit      |
| `pnpm release:notes` | Draft the next `docs/CHANGELOG.md` section (see below) |

## Release notes

`scripts/release-notes.mjs` drafts the next section of [docs/CHANGELOG.md](docs/CHANGELOG.md) with a
Claude Agent SDK run (`claude-haiku-5-5`) and leaves it as an uncommitted change for you to review.

```bash
pnpm release:notes                   # range: latest v* tag..HEAD; version: see below
pnpm release:notes --version 0.2.0   # or name the version
git diff docs/CHANGELOG.md           # review, then commit and tag by hand
```

Without `--version`, a breaking commit (`type!:`) bumps the major (the minor before 1.0), any `feat` the minor,
anything else the patch. Locally it uses your `claude` login (claude.ai OAuth); no key is needed. It refuses to
run (exit 1) when the changelog already has that version's section or has uncommitted changes. It exits 2 when
the agent's notes do not match git or its edit. The new section must sit right below `## Unreleased` and match
the JSON line for line, and the rest of the file must stay as it was (blank lines aside). Tool calls and the run's cost
go to stderr, the agent's JSON to stdout.

In CI, the manual `release-notes` workflow (`.github/workflows/release-notes.yml`, optional `version` input)
runs the same command and uploads the result as `release.patch`; apply it with `git apply release.patch`. With
no commits since the last tag the run stays green with a notice and uploads nothing. It never commits, tags,
pushes or opens a PR. The `ci` workflow runs `pnpm check` on pull requests and on pushes to `main`.

Four things keep it honest.

- The SDK enforces the JSON schema on the answer, and the script checks it again and prints `[verify] schema OK`.
- The agent may edit only `docs/CHANGELOG.md`, so `git diff > release.patch` applies with `git apply` on another
  checkout of the same commit. Nothing is committed, tagged or pushed.
- The run stops after `MAX_TURNS = 8`, a $0.25 budget or a 180 s timeout, and the run header prints these limits.
- CI passes `ANTHROPIC_API_KEY` from `secrets.ANTHROPIC_API_KEY`, and the repo holds no key.

## Release

Open a pull request that raises `version` in `package.json` and adds a `## [X.Y.Z]` section to
[docs/CHANGELOG.md](docs/CHANGELOG.md) and `docs/release-notes.md`. After the merge the `release` workflow tags the
merge commit and publishes the release with those notes and the list of merged pull requests. A merge that leaves the
version alone releases nothing.

## License

MIT, see [LICENSE](LICENSE).

