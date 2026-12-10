// Turns HTTP routes.
import type { FastifyInstance } from 'fastify';

import type { RollService } from '../../app/service.js';

const rollResponse = {
  type: 'object',
  required: ['id', 'playerId', 'dice', 'from', 'to', 'salary', 'createdAt'],
  properties: {
    id: { type: 'string', format: 'uuid' },
    playerId: { type: 'string', format: 'uuid' },
    dice: { type: 'array', items: { type: 'integer' }, minItems: 2, maxItems: 2 },
    from: { type: 'integer' },
    to: { type: 'integer' },
    salary: { type: 'integer' },
    createdAt: { type: 'string', format: 'date-time' },
  },
  additionalProperties: false,
} as const;

export function registerRollRoutes(app: FastifyInstance, rolls: RollService): void {
  app.post<{ Body: { playerId: string } }>(
    '/rolls',
    {
      schema: {
        body: {
          type: 'object',
          required: ['playerId'],
          properties: { playerId: { type: 'string', format: 'uuid' } },
          additionalProperties: false,
        },
        response: { 201: rollResponse },
      },
    },
    async (req, reply) => reply.status(201).send(rolls.roll(req.body.playerId)),
  );
}
