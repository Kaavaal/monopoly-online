// Bank use cases. No transaction here: the caller (turns) wraps credit together with its own writes.
import { notFound } from '../../shared/errors.js';
import { type AccountRepository, START_BALANCE, validateAmount } from '../domain/account.js';

export type AccountService = ReturnType<typeof createAccountService>;

export function createAccountService(accounts: AccountRepository, refs: { playerExists(id: string): boolean }) {
  function known(playerId: string): void {
    if (!refs.playerExists(playerId)) throw notFound(`player ${playerId} not found`);
  }

  return {
    balance(playerId: string): number {
      known(playerId);
      return accounts.balanceOf(playerId) ?? START_BALANCE;
    },

    credit(playerId: string, amount: number): void {
      known(playerId);
      validateAmount(amount);
      accounts.credit(playerId, amount);
    },
  };
}
