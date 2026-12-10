// Read-only MCP server over the monopoly-online HTTP API: an agent sees rooms and who owns which title deed
// without SQL. Stdio transport; MONOPOLY_API_URL points at a running backend (default http://localhost:8080).
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { pathToFileURL } from 'node:url';
import { z } from 'zod';

interface Room {
  id: string;
  createdAt: string;
  full: boolean;
  members: { playerId: string; name: string; joinedAt: string }[];
}

interface Property {
  name: string;
  colorGroup: string;
  price: number;
  rent: number;
  ownerId: string | null;
}

/** A failure the agent can act on. It becomes isError with this message; any other error is thrown. */
class ToolFailure extends Error {}

export function createServer(apiUrl: string): McpServer {
  const server = new McpServer({ name: 'monopoly', version: '0.1.0' });

  async function getJson<T>(path: string, notFound?: string): Promise<T> {
    let url: URL;
    try {
      url = new URL(path, apiUrl);
    } catch (cause) {
      throw new ToolFailure(`MONOPOLY_API_URL is not a valid URL: ${apiUrl}; expected e.g. http://localhost:8080`, {
        cause,
      });
    }
    let res: Response;
    try {
      res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    } catch (cause) {
      throw new ToolFailure(
        `cannot reach the monopoly-online API at ${apiUrl}; start it with pnpm dev or set MONOPOLY_API_URL`,
        { cause },
      );
    }
    if (res.status === 404 && notFound) throw new ToolFailure(notFound);
    if (!res.ok) throw new Error(`GET ${path}: ${res.status} ${await res.text()}`);
    return (await res.json()) as T;
  }

  async function run(load: () => Promise<unknown>) {
    try {
      return { content: [{ type: 'text' as const, text: JSON.stringify(await load(), null, 2) }] };
    } catch (err) {
      if (!(err instanceof ToolFailure)) throw err;
      return { content: [{ type: 'text' as const, text: err.message }], isError: true };
    }
  }

  server.registerTool(
    'list_rooms',
    {
      title: 'List rooms',
      description:
        'Every game room with the names of its members and whether it is full (8 members). ' +
        'Start here to find a room id for get_room.',
      annotations: { readOnlyHint: true },
    },
    () =>
      run(async () =>
        (await getJson<Room[]>('/rooms')).map((r) => ({
          id: r.id,
          full: r.full,
          members: r.members.map((m) => m.name),
        })),
      ),
  );

  server.registerTool(
    'get_room',
    {
      title: 'Get room',
      description:
        'One room as the game sees it now: its members in the order they joined and the title deeds each ' +
        'member owns. Title deeds are not tied to a room yet, so these are all deeds the player owns.',
      inputSchema: { roomId: z.uuid().describe('Room id, as list_rooms returns it') },
      annotations: { readOnlyHint: true },
    },
    ({ roomId }) =>
      run(async () => {
        const room = await getJson<Room>(
          `/rooms/${roomId}`,
          `room ${roomId} not found; call list_rooms for the ids of existing rooms`,
        );
        const deeds = await getJson<Property[]>('/properties');
        return {
          id: room.id,
          createdAt: room.createdAt,
          full: room.full,
          members: room.members.map((m) => ({
            playerId: m.playerId,
            name: m.name,
            titleDeeds: deeds
              .filter((d) => d.ownerId === m.playerId)
              .map(({ name, colorGroup, price, rent }) => ({ name, colorGroup, price, rent })),
          })),
        };
      }),
  );

  return server;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  await createServer(process.env.MONOPOLY_API_URL ?? 'http://localhost:8080').connect(new StdioServerTransport());
}
