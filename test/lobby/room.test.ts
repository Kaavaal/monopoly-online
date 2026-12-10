import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createLobbyModule, type LobbyApi } from '../../src/lobby/module.js';
import { makeTestApp } from '../helpers/app.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

let app: FastifyInstance;
let db: ReturnType<typeof makeTestApp>['db'];
let playerCount = 0;

beforeEach(() => {
  ({ app, db } = makeTestApp());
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
    expectError(await getRoom('nope'), 400, 'invalid', /params\/id\b/);
  });
});

function join(roomId: string, payload: object) {
  return app.inject({ method: 'POST', url: `/rooms/${roomId}/members`, payload });
}

/** A room created by a fresh player and joined by fresh players until it has `size` members. */
async function roomOf(size: number) {
  const room = await createRoomOk((await player()).id);
  for (let i = 1; i < size; i++) {
    expect((await join(room.id, { playerId: (await player()).id })).statusCode).toBe(200);
  }
  return (await getRoom(room.id)).json();
}

describe('POST /rooms/:id/members', () => {
  it('seats a player in a room with members and shows all of them', async () => {
    const alice = await player('Alice');
    const bob = await player('Bob');
    const room = await createRoomOk(alice.id);
    const res = await join(room.id, { playerId: bob.id });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      ...room,
      members: [room.members[0], { playerId: bob.id, name: 'Bob', joinedAt: expect.any(String) }],
    });
    expect((await getRoom(room.id)).json()).toEqual(res.json());
  });

  it('seats the 8th member and the room looks up as full', async () => {
    const room = await roomOf(7);
    expect(room.full).toBe(false);
    const res = await join(room.id, { playerId: (await player()).id });
    expect(res.statusCode).toBe(200);
    expect(res.json().members).toHaveLength(8);
    expect(res.json().full).toBe(true);
    expect((await getRoom(room.id)).json().full).toBe(true);
    expect((await listRooms()).json()[0].full).toBe(true);
  });

  it('refusal 5: a full room is 409 and the room is unchanged', async () => {
    const room = await roomOf(8);
    expectError(await join(room.id, { playerId: (await player()).id }), 409, 'conflict', /at most 8/);
    expect((await getRoom(room.id)).json()).toEqual(room);
  });

  it('refusal 4: a player in another room is 409 and stays in their room', async () => {
    const alice = await player();
    const mine = await createRoomOk(alice.id);
    const other = await createRoomOk((await player()).id);
    expectError(await join(other.id, { playerId: alice.id }), 409, 'conflict', /leave your current room first/);
    expect((await getRoom(mine.id)).json()).toEqual(mine);
    expect((await getRoom(other.id)).json()).toEqual(other);
  });

  it('refusal 3: joining your own room again is 409 and you are counted once', async () => {
    const alice = await player();
    const room = await createRoomOk(alice.id);
    expectError(await join(room.id, { playerId: alice.id }), 409, 'conflict', /already in this room/);
    expect((await getRoom(room.id)).json()).toEqual(room);
  });

  it('refusal 3 before 5: a member of a full room joining it again hears they are already in it', async () => {
    const room = await roomOf(8);
    expectError(await join(room.id, { playerId: room.members[0].playerId }), 409, 'conflict', /already in this room/);
  });

  it('refusal 4 before 5: a member of another room joining a full room hears to leave first', async () => {
    const full = await roomOf(8);
    const alice = await player();
    await createRoomOk(alice.id);
    expectError(await join(full.id, { playerId: alice.id }), 409, 'conflict', /leave your current room first/);
  });

  it('refusal 1: an unknown room is 404, even for an unknown player', async () => {
    expectError(await join(UNKNOWN_ID, { playerId: (await player()).id }), 404, 'not_found', /room/);
    expectError(await join(UNKNOWN_ID, { playerId: UNKNOWN_ID }), 404, 'not_found', /room/);
  });

  it('refusal 2: an unknown player is 404 and the room is unchanged', async () => {
    const room = await createRoomOk((await player()).id);
    expectError(await join(room.id, { playerId: UNKNOWN_ID }), 404, 'not_found', /player/);
    expect((await getRoom(room.id)).json()).toEqual(room);
  });

  it.each([
    ['a non-uuid room id', 'nope', { playerId: UNKNOWN_ID }, /params\/id\b/],
    ['a non-uuid playerId', UNKNOWN_ID, { playerId: 'nope' }, /playerId/],
    ['a missing playerId', UNKNOWN_ID, {}, /playerId/],
    ['an unknown field', UNKNOWN_ID, { playerId: UNKNOWN_ID, seat: 1 }, /.+/],
  ])('rejects %s with 400', async (_, roomId, payload, message) => {
    expectError(await join(roomId, payload), 400, 'invalid', message);
  });

  it('lets exactly one of two simultaneous joins into a room of 7 in', async () => {
    const room = await roomOf(7);
    const [a, b] = [await player(), await player()];
    const results = await Promise.all([join(room.id, { playerId: a.id }), join(room.id, { playerId: b.id })]);
    expect(results.map((r) => r.statusCode).sort()).toEqual([200, 409]);
    expect((await getRoom(room.id)).json().members).toHaveLength(8);
  });
});

function leave(roomId: string, playerId: string) {
  return app.inject({ method: 'DELETE', url: `/rooms/${roomId}/members/${playerId}` });
}

describe('DELETE /rooms/:id/members/:playerId', () => {
  it('removes the member and keeps the room with the others', async () => {
    const alice = await player('Alice');
    const bob = await player('Bob');
    const room = await createRoomOk(alice.id);
    const joined = (await join(room.id, { playerId: bob.id })).json();
    const res = await leave(room.id, alice.id);
    expect(res.statusCode).toBe(204);
    expect(res.body).toBe('');
    expect((await getRoom(room.id)).json()).toEqual({ ...joined, members: [joined.members[1]] });
  });

  it('keeps the room as an empty room when the last member leaves', async () => {
    const alice = await player();
    const room = await createRoomOk(alice.id);
    expect((await leave(room.id, alice.id)).statusCode).toBe(204);
    expect((await getRoom(room.id)).json()).toEqual({ ...room, members: [], full: false });
    expect((await listRooms()).json()).toEqual([{ ...room, members: [], full: false }]);
  });

  it('lets any player join an empty room, the one who left included', async () => {
    const alice = await player();
    const room = await createRoomOk(alice.id);
    await leave(room.id, alice.id);
    const bob = await player();
    const res = await join(room.id, { playerId: bob.id });
    expect(res.statusCode).toBe(200);
    expect(res.json().members.map((m: { playerId: string }) => m.playerId)).toEqual([bob.id]);
    expect((await join(room.id, { playerId: alice.id })).statusCode).toBe(200);
  });

  it('frees the player to create another room', async () => {
    const alice = await player();
    const room = await createRoomOk(alice.id);
    await leave(room.id, alice.id);
    expect((await createRoom({ playerId: alice.id })).statusCode).toBe(201);
  });

  it('refuses a player who is not a member of this room with 409, members unchanged', async () => {
    const alice = await player();
    const room = await createRoomOk(alice.id);
    const outsider = await player();
    expectError(await leave(room.id, outsider.id), 409, 'conflict', /not a member of this room/);
    const elsewhere = await createRoomOk(outsider.id);
    expectError(await leave(room.id, outsider.id), 409, 'conflict', /not a member of this room/);
    expect((await getRoom(room.id)).json()).toEqual(room);
    expect((await getRoom(elsewhere.id)).json()).toEqual(elsewhere);
  });

  it('answers 404 for an unknown room, even for an unknown player', async () => {
    const alice = await player();
    const room = await createRoomOk(alice.id);
    expectError(await leave(UNKNOWN_ID, alice.id), 404, 'not_found', /room/);
    expectError(await leave(UNKNOWN_ID, UNKNOWN_ID), 404, 'not_found', /room/);
    expect((await getRoom(room.id)).json()).toEqual(room);
  });

  it('answers 404 for an unknown player', async () => {
    const room = await createRoomOk((await player()).id);
    expectError(await leave(room.id, UNKNOWN_ID), 404, 'not_found', /player/);
    expect((await getRoom(room.id)).json()).toEqual(room);
  });

  it.each([
    ['a non-uuid room id', 'nope', UNKNOWN_ID, /params\/id\b/],
    ['a non-uuid playerId', UNKNOWN_ID, 'nope', /playerId/],
  ])('rejects %s with 400', async (_, roomId, playerId, message) => {
    expectError(await leave(roomId, playerId), 400, 'invalid', message);
  });
});

describe('LobbyApi.rooms.sameRoom', () => {
  // LobbyApi has no route: players are seated through HTTP, the question is asked on a module built on the same db.
  let api: LobbyApi;
  let a: { id: string };
  let b: { id: string };
  let c: { id: string };
  let loner: { id: string };
  let roomId: string;

  beforeEach(async () => {
    api = createLobbyModule({ db }).api;
    [a, b, c, loner] = [await player(), await player(), await player(), await player()];
    roomId = (await createRoomOk(a.id)).id;
    expect((await join(roomId, { playerId: b.id })).statusCode).toBe(200);
    await createRoomOk(c.id);
  });

  it('is true for two members of one room', () => {
    expect(api.rooms.sameRoom(a.id, b.id)).toBe(true);
    expect(api.rooms.sameRoom(b.id, a.id)).toBe(true);
  });

  it('is false for members of different rooms', () => {
    expect(api.rooms.sameRoom(a.id, c.id)).toBe(false);
  });

  it('is false when one player is in no room', () => {
    expect(api.rooms.sameRoom(a.id, loner.id)).toBe(false);
    expect(api.rooms.sameRoom(loner.id, a.id)).toBe(false);
  });

  it('is false when both players are in no room, the same player included', async () => {
    const other = await player();
    expect(api.rooms.sameRoom(loner.id, other.id)).toBe(false);
    expect(api.rooms.sameRoom(loner.id, loner.id)).toBe(false);
  });

  it('is false for an unknown id', () => {
    expect(api.rooms.sameRoom(a.id, UNKNOWN_ID)).toBe(false);
    expect(api.rooms.sameRoom(UNKNOWN_ID, UNKNOWN_ID)).toBe(false);
  });

  it('follows a member who leaves', async () => {
    expect((await leave(roomId, b.id)).statusCode).toBe(204);
    expect(api.rooms.sameRoom(a.id, b.id)).toBe(false);
  });
});

describe('invariants under simultaneous requests (QG-1)', () => {
  it('keeps every room at 8 members or fewer and every player in one room at most, over 100 rounds', async () => {
    const statuses = new Set<number>();
    for (let round = 0; round < 100; round++) {
      const seven = await roomOf(7);
      const [p, q, r] = [await player(), await player(), await player()];
      const one = await createRoomOk((await player()).id);
      const two = await createRoomOk((await player()).id);
      const secondAttempt =
        round % 2 === 0 ? join(two.id, { playerId: r.id }) : createRoom({ playerId: r.id });
      const [joinP, joinQ, firstAttempt, second] = await Promise.all([
        join(seven.id, { playerId: p.id }),
        join(seven.id, { playerId: q.id }),
        join(one.id, { playerId: r.id }),
        secondAttempt,
      ]);
      for (const res of [joinP, joinQ, firstAttempt, second]) statuses.add(res.statusCode);
      expect([joinP.statusCode, joinQ.statusCode].sort()).toEqual([200, 409]);
      expect([firstAttempt.statusCode, second.statusCode].filter((s) => s < 300)).toHaveLength(1);
    }
    // Never a 500 from a constraint the service let through: joins answer 200 or 409, creates 201 or 409.
    expect([...statuses].filter((s) => ![200, 201, 409].includes(s))).toEqual([]);

    const overfull = db
      .prepare('SELECT room_id FROM room_members GROUP BY room_id HAVING count(*) > 8')
      .all();
    const twoRooms = db
      .prepare('SELECT player_id FROM room_members GROUP BY player_id HAVING count(*) > 1')
      .all();
    expect(overfull).toEqual([]);
    expect(twoRooms).toEqual([]);
  });
});

describe('one room per player in storage (ADR-0001)', () => {
  it('rejects a second membership row for a seated player', async () => {
    const { id } = await player();
    await createRoomOk(id);
    const other = await createRoomOk((await player()).id);
    const insert = db.prepare('INSERT INTO room_members (room_id, player_id, joined_at) VALUES (?, ?, ?)');
    expect(() => insert.run(other.id, id, new Date().toISOString())).toThrow(/UNIQUE constraint failed/);
  });
});

describe('deleting a seated player (QG-3)', () => {
  it('frees a seat in a full room that another player can take', async () => {
    const room = await roomOf(8);
    const gone = room.members[3].playerId;
    expect((await app.inject({ method: 'DELETE', url: `/players/${gone}` })).statusCode).toBe(204);
    const after = (await getRoom(room.id)).json();
    expect(after.members).toHaveLength(7);
    expect(after.members.map((m: { playerId: string }) => m.playerId)).not.toContain(gone);
    expect(after.full).toBe(false);
    const res = await join(room.id, { playerId: (await player()).id });
    expect(res.statusCode).toBe(200);
    expect(res.json().full).toBe(true);
  });

  it('leaves an empty room when the only member is deleted', async () => {
    const alice = await player();
    const room = await createRoomOk(alice.id);
    expect((await app.inject({ method: 'DELETE', url: `/players/${alice.id}` })).statusCode).toBe(204);
    expect((await getRoom(room.id)).json()).toEqual({ ...room, members: [], full: false });
  });
});
