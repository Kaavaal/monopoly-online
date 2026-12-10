import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { openDb } from '../../src/shared/db.js';
import { MIGRATIONS_DIR, migrate } from '../../src/shared/migrate.js';

const MIGRATION = '0007_board_release_dead_owners.sql';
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
    const dir = join(tmp, 'migrations');
    mkdirSync(dir);
    for (const f of readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql') && f < MIGRATION)) {
      copyFileSync(join(MIGRATIONS_DIR, f), join(dir, f));
    }
    const db = openDb();
    migrate(db, dir);

    db.prepare("INSERT INTO players (id, name, token, created_at) VALUES (?, 'Alice', 'car', ?)").run(ALICE, '2026-01-01T00:00:00.000Z');
    const deed = db.prepare(
      "INSERT INTO properties (id, name, color_group, price, rent, owner_id, created_at) VALUES (?, ?, 'brown', 100, 10, ?, '2026-01-01T00:00:00.000Z')",
    );
    deed.run('d1', 'Alive', ALICE);
    deed.run('d2', 'Dead', DEAD);
    deed.run('d3', 'Free', null);
    const read = () => db.prepare('SELECT * FROM properties ORDER BY id').all().map((r) => ({ ...r }));
    const before = read();
    expect(before).toHaveLength(3);

    copyFileSync(join(MIGRATIONS_DIR, MIGRATION), join(dir, MIGRATION));
    expect(migrate(db, dir)).toHaveLength(1);

    expect(read()).toEqual(before.map((row) => (row.id === 'd2' ? { ...row, owner_id: null } : row)));
    db.close();
  });
});
