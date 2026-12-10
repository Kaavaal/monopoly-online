// Room use cases. Every rule is checked and written in one synchronous call: nothing awaits between the first
// read and the write, so two requests cannot interleave (ADR-0001).
import { randomUUID } from 'node:crypto';

import { conflict, notFound } from '../../shared/errors.js';
import type { PlayerRepository } from '../domain/player.js';
import { isFull, ROOM_CAPACITY, type Room, type RoomRepository } from '../domain/room.js';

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

    /** Refusals in order: unknown room, unknown player, already in this room, in another room, room full. */
    join(roomId: string, playerId: string): Room {
      const room = get(roomId);
      assertPlayerExists(playerId);
      const current = rooms.roomIdOf(playerId);
      if (current === roomId) throw conflict('the player is already in this room');
      if (current !== undefined) throw conflict('a player can be in only one room; leave your current room first');
      // The cap has no backstop in storage: keep this check and the write below in one synchronous call (ADR-0001).
      if (isFull(room)) throw conflict(`a room holds at most ${ROOM_CAPACITY} members`);
      rooms.addMember(roomId, { playerId, joinedAt: new Date().toISOString() });
      return get(roomId);
    },

    /** The room stays, even when it is left empty. */
    leave(roomId: string, playerId: string): void {
      get(roomId);
      assertPlayerExists(playerId);
      if (!rooms.removeMember(roomId, playerId)) throw conflict('the player is not a member of this room');
    },

    /** False when either player is in no room or does not exist, so two seatless players never match. */
    sameRoom(a: string, b: string): boolean {
      const roomOfA = rooms.roomIdOf(a);
      return roomOfA !== undefined && roomOfA === rooms.roomIdOf(b);
    },

    list(): Room[] {
      return rooms.list();
    },

    get,
  };
}
