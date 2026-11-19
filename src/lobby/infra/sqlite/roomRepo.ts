// RoomRepository on node:sqlite. Member names are joined from players, so a renamed player shows the new name.
import type { Db } from '../../../shared/db.js';
import type { Room, RoomMember, RoomRepository } from '../../domain/room.js';

function toMember(row: Record<string, unknown>): RoomMember {
  return { playerId: String(row.player_id), name: String(row.name), joinedAt: String(row.joined_at) };
}

export function createRoomRepo(db: Db): RoomRepository {
  const insertRoom = db.prepare('INSERT INTO rooms (id, created_at) VALUES (?, ?)');
  const insertMember = db.prepare('INSERT INTO room_members (room_id, player_id, joined_at) VALUES (?, ?, ?)');
  const removeMember = db.prepare('DELETE FROM room_members WHERE room_id = ? AND player_id = ?');
  const byId = db.prepare('SELECT * FROM rooms WHERE id = ?');
  const all = db.prepare('SELECT * FROM rooms ORDER BY created_at, id');
  const membersOf = db.prepare(
    `SELECT m.player_id, p.name, m.joined_at FROM room_members m JOIN players p ON p.id = m.player_id
     WHERE m.room_id = ? ORDER BY m.joined_at, m.rowid`,
  );
  const roomOfPlayer = db.prepare('SELECT room_id FROM room_members WHERE player_id = ?');

  function toRoom(row: Record<string, unknown>): Room {
    const id = String(row.id);
    return { id, createdAt: String(row.created_at), members: membersOf.all(id).map(toMember) };
  }

  return {
    create(room, first) {
      db.exec('BEGIN');
      try {
        insertRoom.run(room.id, room.createdAt);
        insertMember.run(room.id, first.playerId, first.joinedAt);
        db.exec('COMMIT');
      } catch (err) {
        if (db.isTransaction) db.exec('ROLLBACK');
        throw err;
      }
    },
    addMember(roomId, member) {
      insertMember.run(roomId, member.playerId, member.joinedAt);
    },
    removeMember(roomId, playerId) {
      return Number(removeMember.run(roomId, playerId).changes) > 0;
    },
    findById(id) {
      const row = byId.get(id);
      return row && toRoom(row);
    },
    list() {
      return all.all().map(toRoom);
    },
    roomIdOf(playerId) {
      const row = roomOfPlayer.get(playerId);
      return row && String(row.room_id);
    },
  };
}
