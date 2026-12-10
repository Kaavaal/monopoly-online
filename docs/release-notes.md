# Release notes

For whoever runs the server. Every change is in the [changelog](CHANGELOG.md).

## [0.3.0] - 2026-12-10

Players can gather in rooms. A room holds up to eight, and a player sits in one room at a time. This creates a room with
its first player in it:

```bash
curl localhost:8080/rooms -H 'content-type: application/json' -d '{"playerId":"<player id>"}'
```

`GET /rooms` shows who sits where. `GET /properties?ownerId=<player id>` lists what one player owns.

There is still no login. Anyone who can reach the server can seat a player or remove one.

### Upgrading from 0.2.0

Stop the server, copy the database file, then:

```bash
git fetch --tags
git checkout v0.3.0
pnpm install
pnpm start
```

The first start adds two tables and leaves existing data alone. You can go back to v0.2.0 on the same database.

Check two things before you upgrade:

- The server now reads `PORT` and `DB_PATH` from `.env` if the file is there. Variables set in the shell still win.
- Clients get 400 for a misspelt parameter on `GET /properties`, and for a tab or line break inside a player name. Names
  already saved stay as they are.
