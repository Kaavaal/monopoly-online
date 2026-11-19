// Room use cases. Every rule is checked and written in one synchronous call: nothing awaits between the first
// read and the write, so two requests cannot interleave (ADR-0001).
import { randomUUID } from 'node:crypto';

import { conflict, notFound } from '../../shared/errors.js';
import type { PlayerRepository } from '../domain/player.js';
import type { Room, RoomRepository } from '../domain/room.js';

export type RoomService = ReturnType<typeof createRoomService>;

export function createRoomService(rooms: RoomRepository, players: PlayerRepository) {
  function get(id: string): Room {
    const room = rooms.findById(id);
    if (!room) throw notFound(`room ${id} not found`);
    return room;
  }

  function assertPlayerExists(playerId: string): void {
    if (!players.findById(playerId)) throw notFound(`player ${playerId} not found`);
  }

  return {
    create(playerId: string): Room {
      assertPlayerExists(playerId);
      if (rooms.roomIdOf(playerId) !== undefined) {
        throw conflict('a player can be in only one room at a time; leave your room first');
      }
      const now = new Date().toISOString();
      const id = randomUUID();
      rooms.create({ id, createdAt: now }, { playerId, joinedAt: now });
      return get(id);
    },

    list(): Room[] {
      return rooms.list();
    },

    get,
  };
}
