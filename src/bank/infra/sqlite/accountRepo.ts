// AccountRepository on node:sqlite. Plain statements only: no BEGIN, the caller owns the transaction.
import type { Db } from '../../../shared/db.js';
import { type AccountRepository, START_BALANCE } from '../../domain/account.js';

export function createAccountRepo(db: Db): AccountRepository {
  const byPlayer = db.prepare('SELECT balance FROM accounts WHERE player_id = ?');
  const upsert = db.prepare(
    'INSERT INTO accounts (player_id, balance) VALUES (:playerId, :start + :amount) ON CONFLICT (player_id) DO UPDATE SET balance = balance + :amount',
  );

  return {
    balanceOf(playerId) {
      const row = byPlayer.get(playerId);
      return row === undefined ? undefined : Number(row.balance);
    },
    credit(playerId, amount) {
      upsert.run({ playerId, start: START_BALANCE, amount });
    },
  };
}
