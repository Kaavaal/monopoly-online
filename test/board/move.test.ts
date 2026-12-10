import { describe, expect, it } from 'vitest';

import { advance } from '../../src/board/domain/space.js';

describe('advance', () => {
  it('moves forward without passing Go', () => {
    expect(advance(0, 7)).toEqual({ to: 7, passedGo: false });
  });

  it('wraps past Go', () => {
    expect(advance(38, 5)).toEqual({ to: 3, passedGo: true });
  });

  it('counts landing on Go', () => {
    expect(advance(30, 10)).toEqual({ to: 0, passedGo: true });
  });

  it('rejects a position or step count off the board', () => {
    expect(() => advance(40, 3)).toThrow();
    expect(() => advance(-1, 3)).toThrow();
    expect(() => advance(0, 0)).toThrow();
    expect(() => advance(0, 13)).toThrow();
    expect(() => advance(0, 2.5)).toThrow();
  });
});
