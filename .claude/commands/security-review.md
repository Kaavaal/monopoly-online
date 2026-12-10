---
description: Security pass over the branch diff, with this project's own rule
---

Read `git diff origin/main...HEAD` and the code it touches. Follow every value that comes from a request to where
it ends up: SQL, a path, a shell command, a response.

Report each real problem with `file:line`, a request that triggers it, and the fix. P0 and P1 are defined in
AGENTS.md. If there is nothing, say so.

## Project rule

INPUT-1 (P1): a route that reads a query or a body has a schema for it with `additionalProperties: false`. There
is no login, so the schema is the only check. A misspelt filter that is silently dropped returns every player's
rows. Put `INPUT-1` in the finding.
