// Lobby context: players and rooms. Other contexts reach it only through LobbyApi.
import type { FastifyInstance } from 'fastify';

import type { Db } from '../shared/db.js';
import { createRoomService } from './app/roomService.js';
import { createPlayerService } from './app/service.js';
import { registerRoomRoutes } from './infra/http/roomRoutes.js';
import { registerPlayerRoutes } from './infra/http/routes.js';
import { createPlayerRepo } from './infra/sqlite/playerRepo.js';
import { createRoomRepo } from './infra/sqlite/roomRepo.js';

export interface LobbyApi {
  players: { exists(id: string): boolean; nameOf(id: string): string | undefined };
  rooms: { sameRoom(a: string, b: string): boolean };
}

export function createLobbyModule(deps: { db: Db }): {
  register(app: FastifyInstance): void;
  api: LobbyApi;
} {
  const playerRepo = createPlayerRepo(deps.db);
  const players = createPlayerService(playerRepo);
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
      },
      rooms: { sameRoom: (a, b) => rooms.sameRoom(a, b) },
    },
  };
}
