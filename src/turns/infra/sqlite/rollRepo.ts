// RollRepository on node:sqlite.
import type { Db } from '../../../shared/db.js';
import type { RollRepository } from '../../domain/roll.js';

export function createRollRepo(db: Db): RollRepository {
  const insert = db.prepare(
    'INSERT INTO rolls (id, player_id, die1, die2, from_space, to_space, salary, created_at) VALUES (:id, :playerId, :die1, :die2, :from, :to, :salary, :createdAt)',
  );
  const last = db.prepare('SELECT to_space FROM rolls WHERE player_id = ? ORDER BY rowid DESC LIMIT 1');
  return {
    insert(r) {
      insert.run({ id: r.id, playerId: r.playerId, die1: r.dice[0], die2: r.dice[1], from: r.from, to: r.to, salary: r.salary, createdAt: r.createdAt });
    },
    positionOf(playerId) {
      const row = last.get(playerId);
      return row ? Number(row.to_space) : 0;
    },
  };
}
