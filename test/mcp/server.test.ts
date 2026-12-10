import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createServer } from '../../mcp/server.js';
import { makeTestApp } from '../helpers/app.js';

let app: FastifyInstance;
let client: Client;

async function connect(apiUrl: string): Promise<Client> {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await createServer(apiUrl).connect(serverSide);
  const c = new Client({ name: 'test', version: '0.0.0' });
  await c.connect(clientSide);
  return c;
}

async function post(url: string, payload: object): Promise<{ id: string }> {
  const res = await app.inject({ method: 'POST', url, payload });
  expect(res.statusCode).toBe(201);
  return res.json();
}

function text(result: Awaited<ReturnType<Client['callTool']>>): string {
  const [first] = result.content as { type: string; text: string }[];
  return first?.text ?? '';
}

beforeEach(async () => {
  ({ app } = makeTestApp());
  const address = await app.listen({ port: 0, host: '127.0.0.1' });
  client = await connect(address);
});

afterEach(async () => {
  await client.close();
  await app.close();
});

describe('monopoly MCP server', () => {
  it('offers two read-only tools', async () => {
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(['get_room', 'list_rooms']);
    for (const tool of tools) expect(tool.annotations?.readOnlyHint).toBe(true);
  });

  it('list_rooms shows each room with its members by name and whether it is full', async () => {
    const ann = await post('/players', { name: 'Ann', token: 'car' });
    const room = await post('/rooms', { playerId: ann.id });

    const result = await client.callTool({ name: 'list_rooms', arguments: {} });

    expect(result.isError).toBeFalsy();
    expect(JSON.parse(text(result))).toEqual([
      { id: room.id, full: false, members: ['Ann'] },
    ]);
  });

  it('get_room shows the members and the title deeds each of them owns', async () => {
    const ann = await post('/players', { name: 'Ann', token: 'car' });
    const bob = await post('/players', { name: 'Bob', token: 'dog' });
    const room = await post('/rooms', { playerId: ann.id });
    await app.inject({ method: 'POST', url: `/rooms/${room.id}/members`, payload: { playerId: bob.id } });
    await post('/properties', { name: 'Boardwalk', colorGroup: 'dark-blue', price: 400, rent: 50, ownerId: ann.id });
    await post('/properties', { name: 'Park Place', colorGroup: 'dark-blue', price: 350, rent: 35 });

    const result = await client.callTool({ name: 'get_room', arguments: { roomId: room.id } });

    expect(result.isError).toBeFalsy();
    const view = JSON.parse(text(result));
    expect(view).toMatchObject({ id: room.id, full: false });
    expect(view.members).toEqual([
      { playerId: ann.id, name: 'Ann', titleDeeds: [{ name: 'Boardwalk', colorGroup: 'dark-blue', price: 400, rent: 50 }] },
      { playerId: bob.id, name: 'Bob', titleDeeds: [] },
    ]);
  });

  it('get_room on an unknown room is a tool error that points to list_rooms', async () => {
    const result = await client.callTool({
      name: 'get_room',
      arguments: { roomId: '00000000-0000-4000-8000-000000000000' },
    });

    expect(result.isError).toBe(true);
    expect(text(result)).toContain('list_rooms');
  });

  it('a backend that is not running is a tool error that names the url', async () => {
    const down = await connect('http://127.0.0.1:9');

    const result = await down.callTool({ name: 'list_rooms', arguments: {} });

    expect(result.isError).toBe(true);
    expect(text(result)).toContain('http://127.0.0.1:9');
    await down.close();
  });

  it('an api url without a scheme is a tool error about the url, not about a stopped backend', async () => {
    const bad = await connect('localhost:8080');

    const result = await bad.callTool({ name: 'list_rooms', arguments: {} });

    expect(result.isError).toBe(true);
    expect(text(result)).toContain('not a valid URL');
    expect(text(result)).not.toContain('pnpm dev');
    await bad.close();
  });

  it('started as .mcp.json says, it calls the PORT from .env', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'monopoly-mcp-'));
    const { port } = app.server.address() as AddressInfo;
    writeFileSync(join(dir, '.env'), `PORT=${port}\n`);
    // Claude Code puts the default in place of an unset ${VAR:-default}.
    const config = readFileSync('.mcp.json', 'utf8').replace(/\$\{\w+:-(.*?)\}/g, '$1');
    const { monopoly } = JSON.parse(config).mcpServers;
    const args = monopoly.args.map((arg: string) => (arg === 'mcp/server.ts' ? resolve(arg) : arg));
    const spawned = new Client({ name: 'test', version: '0.0.0' });
    try {
      await spawned.connect(new StdioClientTransport({ ...monopoly, args, cwd: dir }));

      const result = await spawned.callTool({ name: 'list_rooms', arguments: {} });

      expect(text(result)).toBe('[]');
    } finally {
      await spawned.close();
      rmSync(dir, { recursive: true });
    }
  });
});
