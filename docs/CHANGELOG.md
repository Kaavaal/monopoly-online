# Changelog

## Unreleased

## [0.3.0] - 2026-12-10

### Added

- Rooms for up to 8 players: create, join, leave, list, look up (3743192, f6bcdf9, 719374e, 5589d3e, b16f0ed, b23aa93)
- `GET /properties?ownerId=` lists one player's properties (8b86957)
- Read-only MCP server that shows the rooms to an agent (82823d8, cb3be84, 868a566)
- `PORT` and `DB_PATH` can be set in `.env` (701a350, 607509d)

### Changed

- Several spaces in a row in a player name become one (18261b7)
- A player name with a tab, line break or other control character is refused with 400 (2badf2b)
- `GET /properties` refuses an unknown query parameter with 400 (a5533bb)

## [0.2.0] - 2026-10-26

### Added

- Player CRUD in the lobby (97f4a88)
- Property CRUD on the board (d984422)
- Owner name included in property responses (9b9686b)

### Internal

- Capstone docs for F1, F2, the plugin, hook probes and comparison (81b4e26, 5dd7381)
- Work log entries for player and property CRUD (54075c4, 88e6c42, 1ad819d)
- Release-notes pipeline on the Agent SDK, with a hardened bash guard (e872da5, 9a525e1)
- CI runs pnpm check and a release-notes suggest workflow (aa5b4a0)
