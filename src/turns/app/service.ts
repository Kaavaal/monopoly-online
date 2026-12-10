// Roll use case: move the player, pay salary at Go. Roll and salary are saved in one transaction.
import { randomInt, randomUUID } from 'node:crypto';

import { notFound } from '../../shared/errors.js';
import { type Roll, type RollRepository, SALARY } from '../domain/roll.js';

export type RollService = ReturnType<typeof createRollService>;

export interface RollPorts {
  playerExists(id: string): boolean;
  advance(from: number, steps: number): { to: number; passedGo: boolean };
  credit(playerId: string, amount: number): void;
  /** Runs `fn` in one transaction: commit on return, rollback on throw. */
  transaction<T>(fn: () => T): T;
}

export function createRollService(rolls: RollRepository, ports: RollPorts) {
  return {
    roll(playerId: string): Roll {
      if (!ports.playerExists(playerId)) throw notFound(`player ${playerId} not found`);
      const dice: [number, number] = [randomInt(1, 7), randomInt(1, 7)];
      return ports.transaction(() => {
        const from = rolls.positionOf(playerId);
        const { to, passedGo } = ports.advance(from, dice[0] + dice[1]);
        const salary = passedGo ? SALARY : 0;
        const roll: Roll = { id: randomUUID(), playerId, dice, from, to, salary, createdAt: new Date().toISOString() };
        if (salary > 0) ports.credit(playerId, salary);
        rolls.insert(roll);
        return roll;
      });
    },
  };
}
