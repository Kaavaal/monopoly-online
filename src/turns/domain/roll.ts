// Roll entity and its repository interface.
export interface Roll {
  id: string;
  playerId: string;
  dice: [number, number];
  from: number;
  to: number;
  salary: number;
  createdAt: string;
}

export interface RollRepository {
  insert(roll: Roll): void;
  /** Space the player stands on: `to` of their latest roll, 0 (Go) if none. */
  positionOf(playerId: string): number;
}

export const SALARY = 200;
