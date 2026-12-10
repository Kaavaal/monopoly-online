// Space: the 40-space ring. Go is space 0. Pure, no state: callers keep the positions.
import { invalid } from '../../shared/errors.js';

export const BOARD_SIZE = 40;
export const STEPS_MAX = 12;

export interface Move {
  to: number;
  /** True when the move passes or lands on Go. */
  passedGo: boolean;
}

export function advance(from: number, steps: number): Move {
  if (!Number.isInteger(from) || from < 0 || from >= BOARD_SIZE) {
    throw invalid(`from must be an integer from 0 to ${BOARD_SIZE - 1}`);
  }
  if (!Number.isInteger(steps) || steps < 1 || steps > STEPS_MAX) {
    throw invalid(`steps must be an integer from 1 to ${STEPS_MAX}`);
  }
  return { to: (from + steps) % BOARD_SIZE, passedGo: from + steps >= BOARD_SIZE };
}
