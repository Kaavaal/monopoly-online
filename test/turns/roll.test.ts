import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { makeTestApp } from '../helpers/app.js';

const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

let app: FastifyInstance;
let db: ReturnType<typeof makeTestApp>['db'];

beforeEach(() => {
  ({ app, db } = makeTestApp());
});

afterEach(async () => {
  await app.close();
});

async function player(): Promise<string> {
  const res = await app.inject({ method: 'POST', url: '/players', payload: { name: 'Ann', token: 'car' } });
  return res.json().id;
}

const roll = (playerId: string) => app.inject({ method: 'POST', url: '/rolls', payload: { playerId } });
const balance = async (playerId: string) =>
  (await app.inject({ method: 'GET', url: `/accounts/${playerId}` })).json().balance;

describe('POST /rolls', () => {
  it('moves from Go by the dice and chains from the last roll', async () => {
    const id = await player();
    let at = 0;
    for (let i = 0; i < 30; i++) {
      const res = await roll(id);
      expect(res.statusCode).toBe(201);
      const r = res.json();
      expect(r.playerId).toBe(id);
      expect(r.dice.every((d: number) => d >= 1 && d <= 6)).toBe(true);
      expect(r.from).toBe(at);
      expect(r.to).toBe((at + r.dice[0] + r.dice[1]) % 40);
      expect(r.salary).toBe(at + r.dice[0] + r.dice[1] >= 40 ? 200 : 0);
      at = r.to;
    }
  });

  it('pays 200 per pass of Go and the account matches the salaries', async () => {
    const id = await player();
    let paid = 0;
    for (let i = 0; i < 60; i++) paid += (await roll(id)).json().salary;
    expect(paid).toBeGreaterThan(0);
    expect(await balance(id)).toBe(1500 + paid);
  });

  it('keeps no roll when the salary cannot be saved', async () => {
    const id = await player();
    db.exec('DROP TABLE accounts'); // credit fails on the first Go pass
    let status = 201;
    for (let i = 0; i < 60 && status === 201; i++) status = (await roll(id)).statusCode;
    expect(status).toBe(500);
    const rows = db.prepare('SELECT to_space, salary FROM rolls WHERE player_id = ?').all(id);
    expect(rows.every((r) => Number(r.salary) === 0)).toBe(true);
  });

  it('404 for an unknown player, 400 for a bad body', async () => {
    expect((await roll(UNKNOWN_ID)).statusCode).toBe(404);
    expect((await roll('nope')).statusCode).toBe(400);
  });
});
