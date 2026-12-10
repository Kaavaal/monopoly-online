# Rooms review findings

Source: `/code-review high main...feat/rooms`, reviewer output as returned (not paraphrased).
Result: no blocking bugs, `pnpm check` green (172 tests). All 8 findings are nits.
The owner fills in every `Decision:`. Do not change code until a decision is written.

## 1. mcp/server.ts:32 — bad URL reported as unreachable backend, no fetch timeout

- **What's wrong:** `new URL(path, apiUrl)` sits inside the try that turns every error into "cannot reach the monopoly-online API". `fetch` also has no timeout.
- **Failure scenario:** `MONOPOLY_API_URL='localhost:8080'` (no scheme) makes `new URL` throw. The agent is told to start the API with `pnpm dev`, which is wrong. If the backend accepts the connection but never answers, `list_rooms` and `get_room` never return.
- **Suggested fix:** build the URL outside the try and report an invalid URL separately. Pass `AbortSignal.timeout(...)` to `fetch`.

Decision: ACCEPT. An invalid URL gets its own tool error, and fetch gets a 5 s timeout. Add a test for the bad URL.

## 2. mcp/server.ts:32 — `new URL` drops the base path prefix

- **What's wrong:** `new URL(path, apiUrl)` drops any path prefix on the base URL. Path-prefixed URLs such as `http://host/api` send requests to `/rooms` instead of `/api/rooms`.
- **Failure scenario:** `MONOPOLY_API_URL=http://gateway/monopoly`. `GET /rooms` resolves to `http://gateway/rooms` and returns 404. `list_rooms` throws a plain Error, and `get_room` reports "room not found" for a room that exists.
- **Suggested fix:** strip the leading slash from `path`, or join with `apiUrl.replace(/\/$/, '') + path`.

Decision: REJECT. The backend is always served from the root; nobody deploys it under a path prefix.

## 3. mcp/server.ts:107 — entry-point guard breaks on symlinked paths

- **What's wrong:** the entry-point guard compares `import.meta.url` with `pathToFileURL(process.argv[1])` without resolving symlinks. If the path Node was launched with differs from the real path, the guard is false. The process then exits with no error and the MCP client sees a dead server.
- **Failure scenario:** the server is started through a symlinked checkout, such as a `/tmp` symlink to `/private/tmp` on macOS, or a symlinked worktree. `connect()` is never called, so the process exits cleanly and the client times out with no diagnostics.
- **Suggested fix:** compare `realpathSync(process.argv[1])` with `fileURLToPath(import.meta.url)`.

Decision: ACCEPT, reproduced: started through a symlink the server exits 0 and says nothing. Use `import.meta.main` instead of realpath; it is there since Node 24.2, our minimum.

## 4. package.json:28 — MCP runtime deps are devDependencies

- **What's wrong:** `@modelcontextprotocol/sdk` and `zod` are devDependencies, but `.mcp.json` runs `node mcp/server.ts` as a runtime tool.
- **Failure scenario:** on a machine set up with `pnpm install --prod`, `.mcp.json` launches the server. The import of `@modelcontextprotocol/sdk` fails with `ERR_MODULE_NOT_FOUND` and the monopoly MCP server never starts.
- **Suggested fix:** move both to `dependencies` if the server is meant to run outside a full dev install, or note that it is dev-only.

Decision: REJECT. The server is a developer tool started from a checkout; the backend in production does not need these packages.

## 5. src/lobby/infra/sqlite/roomRepo.ts:14 — `list()` is N+1 and unbounded

- **What's wrong:** `list()` runs one members query per room (N+1) with no limit or pagination. The PRD accepts unbounded empty rooms from create-and-leave loops, so the list only grows. Both `GET /rooms` and the MCP `list_rooms` return every room.
- **Failure scenario:** after thousands of create-and-leave cycles, `GET /rooms` issues thousands of synchronous queries on the single connection. That blocks the event loop, so every other request waits, and the response and MCP output grow without bound.
- **Suggested fix:** fetch all members in one joined query grouped in code, or add a limit/cursor before the list gets large.

Decision: REJECT for now, stays open. Trial games have 16 players. It belongs with the empty-room cleanup question (PRD §8).

## 6. src/lobby/infra/sqlite/roomRepo.ts:14 — room order is random within one millisecond

- **What's wrong:** rooms are ordered `created_at, id`. `created_at` has millisecond resolution and `id` is a random uuid, so rooms created within the same millisecond come back in random order rather than creation order.
- **Failure scenario:** two rooms created in the same millisecond can appear in either order in `GET /rooms` and `list_rooms`. A client or test that relies on creation order sees it flip between calls.
- **Suggested fix:** add `rowid` as the tiebreaker, as the members query already does.

Decision: REJECT. Players and properties use the same order. The id of a room does not change, so two rooms never swap places between calls.

## 7. mcp/server.ts:1 — commit scope `mcp` is not a bounded context

- **What's wrong:** CLAUDE.md says "Commits: Conventional Commits with the context as scope, e.g. `feat(lobby): create player`". Commit 82823d8 `feat(mcp): read-only rooms server` uses `mcp`, which is not a bounded context (`lobby`, `board`, `bank`, `turns`).
- **Failure scenario:** rule broken: CLAUDE.md > Conventions > Commits. The scope `mcp` is not a context.
- **Suggested fix:** reword the commit, for example `feat(lobby): read-only rooms MCP server`.

Decision: REJECT. The rule is right, but rewording means rewriting the history of feat/rooms. The fixes here use the lobby scope.

## 8. .gitignore:5 — unrelated ignore rules inside a docs commit

- **What's wrong:** the docs commit b2dd9c8 (`docs(lobby): rooms PRD, size S`) also adds `.claude/*.local.md` and `.worktrees/` to `.gitignore`. Neither has anything to do with rooms.
- **Failure scenario:** the unrelated tooling change is buried in a docs commit, so reverting or bisecting the rooms docs also drops the ignore rules.
- **Suggested fix:** move the ignore rules to their own commit or branch.

Decision: REJECT. Same reason as 7.
