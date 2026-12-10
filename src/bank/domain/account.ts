// Bank domain: a player's account. No row means the starting balance (accounts are created lazily).
import { invalid } from '../../shared/errors.js';

export const START_BALANCE = 1500;

export interface AccountRepository {
  /** Balance, or undefined when the player has no row yet. */
  balanceOf(playerId: string): number | undefined;
  /** Adds amount to the balance, creating the row at START_BALANCE first. */
  credit(playerId: string, amount: number): void;
}

export function validateAmount(amount: number): number {
  if (!Number.isInteger(amount) || amount < 1) throw invalid('amount must be a positive integer');
  return amount;
}
