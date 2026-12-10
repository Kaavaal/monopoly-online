# Rules guide: where each rule is enforced

- One room per player: app `src/lobby/app/roomService.ts` `create` and `join` (check `rooms.roomIdOf`) AND SQL `migrations/0004_lobby_rooms.sql` (`room_members.player_id UNIQUE`). Both. Client gets 409 `conflict` from the service; the DB constraint is only a backstop and is not mapped, so a bypass would be a 500.
- Room max 8 players: constant `ROOM_CAPACITY` and `isFull` in `src/lobby/domain/room.ts`, checked in app `roomService.ts` `join`. Code only, no DB constraint (0004 comment says so). Client gets 409 `conflict`. `create` seats the first member without a cap check.
- Property name unique (case-insensitive): app `src/board/app/service.ts` `assertNameFree` (called from `create` and `update`) via `findByName` in `src/board/infra/sqlite/propertyRepo.ts` (`COLLATE NOCASE`), AND SQL unique index `properties_name_nocase` in `migrations/0003_board_properties.sql`. Both. Client gets 409 `conflict` (`name X is taken`).
- Errors: `notFound` 404 / `conflict` 409 / `invalid` 400, all `AppError` in `src/shared/errors.ts`.
- Safety of check-then-write relies on no `await` between them (ADR-0001), not on the DB, except for the two UNIQUE backstops above.
