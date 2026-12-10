// Migrates a database with the files in `before`, seeds it, migrates it on with `after` and answers the queries.
// stdin: { before, after, seed, queries }, stdout: one array of rows per query.
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

import { migrate } from '../src/shared/migrate.ts';

const { before, after, seed, queries } = JSON.parse(readFileSync(0, 'utf8'));
const db = new DatabaseSync(':memory:');
db.exec('PRAGMA foreign_keys = ON');
migrate(db, before);
db.exec(seed);
migrate(db, after);
console.log(JSON.stringify(queries.map((sql) => db.prepare(sql).all().map((row) => Object.values(row)))));
