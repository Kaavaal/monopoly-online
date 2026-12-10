// Room: a table of at most ROOM_CAPACITY players for one game. A player sits in at most one room at a time.

export const ROOM_CAPACITY = 8;

export interface RoomMember {
  playerId: string;
  name: string;
  joinedAt: string;
}

export interface Room {
  id: string;
  createdAt: string;
  /** Ordered by joinedAt. */
  members: RoomMember[];
}

export interface RoomRepository {
  /** Inserts the room and its first member in one transaction. */
  create(room: { id: string; createdAt: string }, first: { playerId: string; joinedAt: string }): void;
  addMember(roomId: string, member: { playerId: string; joinedAt: string }): void;
  /** Returns false when the player is not a member of this room. */
  removeMember(roomId: string, playerId: string): boolean;
  findById(id: string): Room | undefined;
  list(): Room[];
  /** The id of the room the player sits in, if any. */
  roomIdOf(playerId: string): string | undefined;
}

export function isFull(room: Room): boolean {
  return room.members.length >= ROOM_CAPACITY;
}
