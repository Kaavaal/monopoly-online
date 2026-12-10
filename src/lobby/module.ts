// Lobby context: players and rooms. Other contexts reach it only through LobbyApi.
import type { FastifyInstance } from 'fastify';

import { type Db, transaction } from '../shared/db.js';
import { createRoomService } from './app/roomService.js';
import { createPlayerService } from './app/service.js';
import { registerRoomRoutes } from './infra/http/roomRoutes.js';
import { registerPlayerRoutes } from './infra/http/routes.js';
import { createPlayerRepo } from './infra/sqlite/playerRepo.js';
import { createRoomRepo } from './infra/sqlite/roomRepo.js';

export interface LobbyApi {
  players: {
    exists(id: string): boolean;
    nameOf(id: string): string | undefined;
    /** `cb` runs inside the transaction that deletes the player; a throw rolls the delete back. */
    onDeleted(cb: (id: string) => void): void;
  };
  rooms: { sameRoom(a: string, b: string): boolean };
}

export function createLobbyModule(deps: { db: Db }): {
  register(app: FastifyInstance): void;
  api: LobbyApi;
} {
  const playerRepo = createPlayerRepo(deps.db);
  const deleted: Array<(id: string) => void> = [];
  const players = createPlayerService(playerRepo, { transaction: (fn) => transaction(deps.db, fn), deleted });
  const rooms = createRoomService(createRoomRepo(deps.db), playerRepo);
  return {
    register(app) {
      registerPlayerRoutes(app, players);
      registerRoomRoutes(app, rooms);
    },
    api: {
      players: {
        exists: (id) => playerRepo.findById(id) !== undefined,
        nameOf: (id) => playerRepo.findById(id)?.name,
        onDeleted: (cb) => void deleted.push(cb),
      },
      rooms: { sameRoom: (a, b) => rooms.sameRoom(a, b) },
    },
  };
}
