import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createBankModule } from '../../src/bank/module.js';
import { createLobbyModule } from '../../src/lobby/module.js';
import { openDb } from '../../src/shared/db.js';
import { MIGRATIONS_DIR, migrate } from '../../src/shared/migrate.js';
import { makeTestApp } from '../helpers/app.js';

const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

let app: FastifyInstance;
let db: ReturnType<typeof makeTestApp>['db'];
let playerId: string;

beforeEach(async () => {
  ({ app, db } = makeTestApp());
  const res = await app.inject({ method: 'POST', url: '/players', payload: { name: 'Alice', token: 'car' } });
  playerId = res.json().id;
});

afterEach(async () => {
  await app.close();
});

describe('GET /accounts/:playerId', () => {
  it('shows the starting balance of a new player', async () => {
    const res = await app.inject({ method: 'GET', url: `/accounts/${playerId}` });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ playerId, balance: 1500 });
  });

  it('is 404 for an unknown player', async () => {
    const res = await app.inject({ method: 'GET', url: `/accounts/${UNKNOWN_ID}` });
    expect(res.statusCode).toBe(404);
    expect(res.json().error.code).toBe('not_found');
  });

  it('is 400 for a malformed id', async () => {
    const res = await app.inject({ method: 'GET', url: '/accounts/nope' });
    expect(res.statusCode).toBe(400);
  });
});

describe('DELETE /players/:id', () => {
  it('removes the account of a player who has one', async () => {
    db.prepare('INSERT INTO accounts (player_id, balance) VALUES (?, 1700)').run(playerId);
    const del = await app.inject({ method: 'DELETE', url: `/players/${playerId}` });
    expect(del.statusCode).toBe(204);
    const res = await app.inject({ method: 'GET', url: `/accounts/${playerId}` });
    expect(res.statusCode).toBe(404);
    expect(db.prepare('SELECT 1 FROM accounts WHERE player_id = ?').get(playerId)).toBeUndefined();
  });
});

describe('BankApi', () => {
  function bank() {
    const db = openDb();
    migrate(db, MIGRATIONS_DIR);
    const lobby = createLobbyModule({ db });
    const { api } = createBankModule({ db, lobby: lobby.api });
    return { api, id: insertPlayer(db) };
  }

  function insertPlayer(db: ReturnType<typeof openDb>): string {
    const id = '11111111-1111-4111-8111-111111111111';
    db.prepare("INSERT INTO players (id, name, token, created_at) VALUES (?, 'Bob', 'hat', '2026-01-01T00:00:00.000Z')").run(id);
    return id;
  }

  it('credit adds to the 1500 start and accumulates', () => {
    const { api, id } = bank();
    api.credit(id, 200);
    api.credit(id, 200);
    expect(api.balance(id)).toBe(1900);
  });

  it.each([0, -5, 1.5, Number.NaN])('credit rejects %s', (amount) => {
    const { api, id } = bank();
    expect(() => api.credit(id, amount)).toThrow(/positive integer/);
    expect(api.balance(id)).toBe(1500);
  });

  it('credit and balance are not found for an unknown player', () => {
    const { api } = bank();
    expect(() => api.credit(UNKNOWN_ID, 200)).toThrow(/not found/);
    expect(() => api.balance(UNKNOWN_ID)).toThrow(/not found/);
  });
});
