// Migrates a database with the files in `before`, seeds it, migrates it on with `after` and answers the queries.
// stdin: { before, after, seed, queries }, stdout: per query, its rows or 'refused' when it fails.
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

import { migrate } from '../src/shared/migrate.ts';

const { before, after, seed, queries } = JSON.parse(readFileSync(0, 'utf8'));
const db = new DatabaseSync(':memory:');
db.exec('PRAGMA foreign_keys = ON');
migrate(db, before);
db.exec(seed);
migrate(db, after);
const answer = (sql) => {
  try {
    return db.prepare(sql).all().map((row) => Object.values(row));
  } catch {
    return 'refused';
  }
};
console.log(JSON.stringify(queries.map(answer)));
