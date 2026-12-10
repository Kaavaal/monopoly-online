#!/bin/sh
# Run inside a new worktree: gives it its own port and database file in .env, then installs dependencies.
set -e
cd "$(git rev-parse --show-toplevel)"
if [ "$(git rev-parse --git-dir)" = "$(git rev-parse --git-common-dir)" ]; then
  echo "worktree-env: this is the main checkout, its .env stays as it is" >&2
  exit 1
fi

[ -f .env ] || cp .env.example .env
port=$(node -e 'const s = require("node:net").createServer().listen(0, () => { console.log(s.address().port); s.close(); })')
{
  grep -vE '^(PORT|DB_PATH)=' .env || true
  echo "PORT=$port"
  echo "DB_PATH=monopoly-$(basename "$PWD").db"
} > .env.tmp
mv .env.tmp .env

pnpm install --frozen-lockfile
echo "ready: $(grep -E '^(PORT|DB_PATH)=' .env | tr '\n' ' ')"
