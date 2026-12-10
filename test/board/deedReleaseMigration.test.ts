import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { openDb } from '../../src/shared/db.js';
import { MIGRATIONS_DIR, migrate } from '../../src/shared/migrate.js';

const LAST_OLD = '0006';
const ALICE = '11111111-1111-4111-8111-111111111111';
const DEAD = '22222222-2222-4222-8222-222222222222';

let tmp: string;

beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), 'deed-release-'));
});

afterEach(() => {
  rmSync(tmp, { recursive: true, force: true });
});

describe('migration of deed release', () => {
  it('migration frees deeds of already deleted owners', () => {
    const oldDir = join(tmp, 'old');
    mkdirSync(oldDir);
    for (const f of readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql') && f.slice(0, 4) <= LAST_OLD)) {
      copyFileSync(join(MIGRATIONS_DIR, f), join(oldDir, f));
    }
    const db = openDb();
    migrate(db, oldDir);

    db.prepare("INSERT INTO players (id, name, token, created_at) VALUES (?, 'Alice', 'car', ?)").run(ALICE, '2026-01-01T00:00:00.000Z');
    const deed = db.prepare(
      "INSERT INTO properties (id, name, color_group, price, rent, owner_id, created_at) VALUES (?, ?, 'brown', 100, 10, ?, '2026-01-01T00:00:00.000Z')",
    );
    deed.run('d1', 'Alive', ALICE);
    deed.run('d2', 'Dead', DEAD);
    deed.run('d3', 'Free', null);
    const read = () => db.prepare('SELECT id, owner_id FROM properties ORDER BY id').all().map((r) => ({ ...r }));
    const before = read();
    expect(before).toHaveLength(3);

    const applied = migrate(db, MIGRATIONS_DIR);

    expect(applied.length).toBeGreaterThan(0);
    expect(read()).toEqual([
      { id: 'd1', owner_id: ALICE },
      { id: 'd2', owner_id: null },
      { id: 'd3', owner_id: null },
    ]);
    expect(read()).toHaveLength(before.length);
    db.close();
  });
});
