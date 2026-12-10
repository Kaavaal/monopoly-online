// Bank HTTP routes. Unknown player is 404 from the service.
import type { FastifyInstance } from 'fastify';

import type { AccountService } from '../../app/service.js';

export function registerAccountRoutes(app: FastifyInstance, accounts: AccountService): void {
  app.get<{ Params: { playerId: string } }>(
    '/accounts/:playerId',
    {
      schema: {
        params: {
          type: 'object',
          required: ['playerId'],
          properties: { playerId: { type: 'string', format: 'uuid' } },
        },
        response: {
          200: {
            type: 'object',
            required: ['playerId', 'balance'],
            properties: { playerId: { type: 'string' }, balance: { type: 'integer' } },
            additionalProperties: false,
          },
        },
      },
    },
    async (req) => ({ playerId: req.params.playerId, balance: accounts.balance(req.params.playerId) }),
  );
}
