// Turns context: dice rolls and moves. Other contexts reach it only through TurnsApi.
import type { FastifyInstance } from 'fastify';

import type { BankApi } from '../bank/module.js';
import type { BoardApi } from '../board/module.js';
import type { LobbyApi } from '../lobby/module.js';
import type { Db } from '../shared/db.js';
import { createRollService } from './app/service.js';
import { registerRollRoutes } from './infra/http/routes.js';
import { createRollRepo } from './infra/sqlite/rollRepo.js';

export interface TurnsApi {}

export function createTurnsModule(deps: { db: Db; lobby: LobbyApi; board: BoardApi; bank: BankApi }): {
  register(app: FastifyInstance): void;
  api: TurnsApi;
} {
  const { db, lobby, board, bank } = deps;
  const rolls = createRollService(createRollRepo(db), {
    playerExists: (id) => lobby.players.exists(id),
    advance: (from, steps) => board.advance(from, steps),
    credit: (playerId, amount) => bank.credit(playerId, amount),
    transaction(fn) {
      db.exec('BEGIN');
      try {
        const result = fn();
        db.exec('COMMIT');
        return result;
      } catch (err) {
        if (db.isTransaction) db.exec('ROLLBACK');
        throw err;
      }
    },
  });
  return {
    register(app) {
      registerRollRoutes(app, rolls);
    },
    api: {},
  };
}
