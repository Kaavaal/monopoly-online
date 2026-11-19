// Room HTTP routes. Ids are uuids, so a bad id is 400 before the service runs.
import type { FastifyInstance } from 'fastify';

import type { RoomService } from '../../app/roomService.js';
import { isFull, type Room } from '../../domain/room.js';

const uuid = { type: 'string', format: 'uuid' } as const;

const room = {
  type: 'object',
  required: ['id', 'createdAt', 'full', 'members'],
  properties: {
    id: uuid,
    createdAt: { type: 'string', format: 'date-time' },
    full: { type: 'boolean' },
    members: {
      type: 'array',
      items: {
        type: 'object',
        required: ['playerId', 'name', 'joinedAt'],
        properties: {
          playerId: uuid,
          name: { type: 'string' },
          joinedAt: { type: 'string', format: 'date-time' },
        },
        additionalProperties: false,
      },
    },
  },
  additionalProperties: false,
} as const;

const idParams = { type: 'object', required: ['id'], properties: { id: uuid } } as const;

const memberParams = {
  type: 'object',
  required: ['id', 'playerId'],
  properties: { id: uuid, playerId: uuid },
} as const;

const playerBody = {
  type: 'object',
  required: ['playerId'],
  properties: { playerId: uuid },
  additionalProperties: false,
} as const;

type IdParams = { id: string };
type MemberParams = { id: string; playerId: string };
type PlayerBody = { playerId: string };

const view = (r: Room) => ({ ...r, full: isFull(r) });

export function registerRoomRoutes(app: FastifyInstance, rooms: RoomService): void {
  app.post<{ Body: PlayerBody }>(
    '/rooms',
    { schema: { body: playerBody, response: { 201: room } } },
    async (req, reply) => reply.status(201).send(view(rooms.create(req.body.playerId))),
  );

  app.get(
    '/rooms',
    { schema: { response: { 200: { type: 'array', items: room } } } },
    async () => rooms.list().map(view),
  );

  app.get<{ Params: IdParams }>(
    '/rooms/:id',
    { schema: { params: idParams, response: { 200: room } } },
    async (req) => view(rooms.get(req.params.id)),
  );

  app.post<{ Params: IdParams; Body: PlayerBody }>(
    '/rooms/:id/members',
    { schema: { params: idParams, body: playerBody, response: { 200: room } } },
    async (req) => view(rooms.join(req.params.id, req.body.playerId)),
  );

  app.delete<{ Params: MemberParams }>(
    '/rooms/:id/members/:playerId',
    { schema: { params: memberParams, response: { 204: { type: 'null' } } } },
    async (req, reply) => {
      rooms.leave(req.params.id, req.params.playerId);
      return reply.status(204).send();
    },
  );
}
