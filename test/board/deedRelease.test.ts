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

async function createPlayer(name: string, token: string): Promise<string> {
  const res = await app.inject({ method: 'POST', url: '/players', payload: { name, token } });
  expect(res.statusCode).toBe(201);
  return res.json().id;
}

async function createDeed(name: string, colorGroup: string, ownerId: string | null) {
  const res = await app.inject({ method: 'POST', url: '/properties', payload: { name, colorGroup, price: 100, rent: 10, ownerId } });
  expect(res.statusCode).toBe(201);
  return res.json() as { id: string; ownerId: string | null };
}

const removePlayer = (id: string) => app.inject({ method: 'DELETE', url: `/players/${id}` });

async function listDeeds(query = '') {
  const res = await app.inject({ method: 'GET', url: `/properties${query}` });
  expect(res.statusCode).toBe(200);
  return res.json() as Array<{ id: string; ownerId: string | null; ownerName: string | null }>;
}

function ownerOf(deeds: Array<{ id: string; ownerId: string | null }>, id: string) {
  const deed = deeds.find((d) => d.id === id);
  expect(deed).toBeDefined();
  return deed!.ownerId;
}

describe('deed release', () => {
  it('deleting a player frees all their deeds', async () => {
    const alice = await createPlayer('Alice', 'car');
    const a = await createDeed('Alpha', 'brown', alice);
    const b = await createDeed('Bravo', 'pink', alice);
    const c = await createDeed('Charlie', 'red', alice);

    expect((await removePlayer(alice)).statusCode).toBe(204);

    const deeds = await listDeeds();
    expect(deeds).toHaveLength(3);
    for (const deed of [a, b, c]) expect(ownerOf(deeds, deed.id)).toBeNull();
    expect(deeds.every((d) => d.ownerName === null)).toBe(true);
    expect(await listDeeds(`?ownerId=${alice}`)).toEqual([]);
  });

  it('deleting a player leaves other deeds alone', async () => {
    const alice = await createPlayer('Alice', 'car');
    const bob = await createPlayer('Bob', 'hat');
    await createDeed('Alpha', 'brown', alice);
    const bobDeed = await createDeed('Bravo', 'pink', bob);
    const free = await createDeed('Charlie', 'red', null);

    expect((await removePlayer(alice)).statusCode).toBe(204);

    const deeds = await listDeeds();
    expect(deeds).toHaveLength(3);
    expect(ownerOf(deeds, bobDeed.id)).toBe(bob);
    expect(ownerOf(deeds, free.id)).toBeNull();
    expect((await listDeeds(`?ownerId=${bob}`)).map((d) => d.id)).toEqual([bobDeed.id]);
  });

  it('a released deed can be bought by another player', async () => {
    const alice = await createPlayer('Alice', 'car');
    const bob = await createPlayer('Bob', 'hat');
    const deed = await createDeed('Alpha', 'brown', alice);

    expect((await removePlayer(alice)).statusCode).toBe(204);
    expect(ownerOf(await listDeeds(), deed.id)).toBeNull();
    const res = await app.inject({ method: 'PATCH', url: `/properties/${deed.id}`, payload: { ownerId: bob } });

    expect(res.statusCode).toBe(200);
    expect(res.json().ownerId).toBe(bob);
    expect(ownerOf(await listDeeds(`?ownerId=${bob}`), deed.id)).toBe(bob);
  });

  it('deleting an unknown player is refused', async () => {
    const alice = await createPlayer('Alice', 'car');
    const deed = await createDeed('Alpha', 'brown', alice);

    const res = await removePlayer(UNKNOWN_ID);

    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ error: { code: 'not_found', message: expect.any(String) } });
    expect(ownerOf(await listDeeds(), deed.id)).toBe(alice);
  });

  it('deleting a player without deeds leaves other deeds alone', async () => {
    const alice = await createPlayer('Alice', 'car');
    const bob = await createPlayer('Bob', 'hat');
    const deed = await createDeed('Alpha', 'brown', alice);

    expect((await removePlayer(bob)).statusCode).toBe(204);

    const deeds = await listDeeds();
    expect(deeds).toHaveLength(1);
    expect(ownerOf(deeds, deed.id)).toBe(alice);
  });

  it('deleting the same player twice is refused the second time and deeds stay unowned', async () => {
    const alice = await createPlayer('Alice', 'car');
    const deed = await createDeed('Alpha', 'brown', alice);

    expect((await removePlayer(alice)).statusCode).toBe(204);
    const second = await removePlayer(alice);

    expect(second.statusCode).toBe(404);
    expect(second.json()).toEqual({ error: { code: 'not_found', message: expect.any(String) } });
    expect(ownerOf(await listDeeds(), deed.id)).toBeNull();
  });

  it('the delete rolls back when releasing the deeds fails', async () => {
    const alice = await createPlayer('Alice', 'car');
    const deed = await createDeed('Alpha', 'brown', alice);
    db.exec(
      "CREATE TEMP TRIGGER fail_release BEFORE UPDATE ON properties BEGIN SELECT RAISE(ABORT, 'release failed'); END",
    );

    const res = await removePlayer(alice);

    expect(res.statusCode).toBe(500);
    db.exec('DROP TRIGGER fail_release');
    expect((await app.inject({ method: 'GET', url: `/players/${alice}` })).statusCode).toBe(200);
    expect(ownerOf(await listDeeds(), deed.id)).toBe(alice);
  });
});
