import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { makeTestApp } from '../helpers/app.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

let app: FastifyInstance;
let playerCount = 0;

beforeEach(() => {
  app = makeTestApp().app;
});

afterEach(async () => {
  await app.close();
});

async function player(name = `Player ${++playerCount}`): Promise<{ id: string; name: string }> {
  const res = await app.inject({ method: 'POST', url: '/players', payload: { name, token: 'car' } });
  expect(res.statusCode).toBe(201);
  return res.json();
}

function createRoom(payload: object) {
  return app.inject({ method: 'POST', url: '/rooms', payload });
}

async function createRoomOk(playerId: string) {
  const res = await createRoom({ playerId });
  expect(res.statusCode).toBe(201);
  return res.json();
}

function getRoom(id: string) {
  return app.inject({ method: 'GET', url: `/rooms/${id}` });
}

function listRooms() {
  return app.inject({ method: 'GET', url: '/rooms' });
}

function expectError(res: { statusCode: number; json(): unknown }, status: number, code: string, message?: RegExp) {
  expect(res.statusCode).toBe(status);
  expect(res.json()).toEqual({ error: { code, message: message ? expect.stringMatching(message) : expect.any(String) } });
}

describe('POST /rooms', () => {
  it('creates a room whose only member is the creator', async () => {
    const alice = await player('Alice');
    const res = await createRoom({ playerId: alice.id });
    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body).toEqual({
      id: expect.stringMatching(UUID),
      createdAt: expect.any(String),
      full: false,
      members: [{ playerId: alice.id, name: 'Alice', joinedAt: expect.any(String) }],
    });
    expect(new Date(body.createdAt).toISOString()).toBe(body.createdAt);
    expect((await getRoom(body.id)).json()).toEqual(body);
  });

  it('refuses a player who already sits in a room with 409, and adds no room', async () => {
    const alice = await player();
    const room = await createRoomOk(alice.id);
    expectError(await createRoom({ playerId: alice.id }), 409, 'conflict', /one room at a time.*leave/i);
    expect((await listRooms()).json()).toEqual([room]);
  });

  it('answers 404 for an unknown player, and adds no room', async () => {
    expectError(await createRoom({ playerId: UNKNOWN_ID }), 404, 'not_found', /player/);
    expect((await listRooms()).json()).toEqual([]);
  });

  it.each([
    ['a non-uuid playerId', { playerId: 'nope' }, /playerId/],
    ['a missing playerId', {}, /playerId/],
    ['an unknown field', { playerId: UNKNOWN_ID, name: 'x' }, /.+/],
  ])('rejects %s with 400', async (_, payload, message) => {
    expectError(await createRoom(payload), 400, 'invalid', message);
    expect((await listRooms()).json()).toEqual([]);
  });
});

describe('GET /rooms', () => {
  it('returns an empty list', async () => {
    const res = await listRooms();
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual([]);
  });

  it('returns every room with its members by name', async () => {
    const alice = await player('Alice');
    const bob = await player('Bob');
    const first = await createRoomOk(alice.id);
    const second = await createRoomOk(bob.id);
    const rooms = (await listRooms()).json();
    expect(rooms).toHaveLength(2);
    expect(rooms).toEqual(expect.arrayContaining([first, second]));
    expect(rooms.map((r: { members: { name: string }[] }) => r.members[0]?.name).sort()).toEqual(['Alice', 'Bob']);
  });

  it('shows the current name of a renamed member', async () => {
    const alice = await player('Alice');
    const room = await createRoomOk(alice.id);
    await app.inject({ method: 'PATCH', url: `/players/${alice.id}`, payload: { name: 'Alicia' } });
    expect((await getRoom(room.id)).json().members[0].name).toBe('Alicia');
  });
});

describe('GET /rooms/:id', () => {
  it('answers 404 for an unknown room', async () => {
    expectError(await getRoom(UNKNOWN_ID), 404, 'not_found', /room/);
  });

  it('answers 400 for a non-uuid id', async () => {
    expectError(await getRoom('nope'), 400, 'invalid', /id/);
  });
});
