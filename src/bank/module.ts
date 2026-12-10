// Bank context: player accounts and money transfers. Other contexts reach it only through BankApi.
import type { FastifyInstance } from 'fastify';

import type { LobbyApi } from '../lobby/module.js';
import type { Db } from '../shared/db.js';
import { createAccountService } from './app/service.js';
import { registerAccountRoutes } from './infra/http/routes.js';
import { createAccountRepo } from './infra/sqlite/accountRepo.js';

export interface BankApi {
  credit(playerId: string, amount: number): void;
  balance(playerId: string): number;
}

export function createBankModule(deps: { db: Db; lobby: LobbyApi }): {
  register(app: FastifyInstance): void;
  api: BankApi;
} {
  const accounts = createAccountService(createAccountRepo(deps.db), {
    playerExists: (id) => deps.lobby.players.exists(id),
  });
  return {
    register(app) {
      registerAccountRoutes(app, accounts);
    },
    api: {
      credit: (playerId, amount) => accounts.credit(playerId, amount),
      balance: (playerId) => accounts.balance(playerId),
    },
  };
}
