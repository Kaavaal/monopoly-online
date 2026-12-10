import { spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { expect, it } from 'vitest';

const HOOK = fileURLToPath(new URL('../../.claude/hooks/block-main-push.sh', import.meta.url));

function repoOn(branch: string): string {
  const dir = mkdtempSync(join(tmpdir(), 'push-hook-'));
  spawnSync('git', ['init', '-q', '-b', branch, dir]);
  return dir;
}

const onMain = repoOn('main');
const onBranch = repoOn('fix/x');

function run(cwd: string, command: string) {
  return spawnSync(HOOK, { input: JSON.stringify({ cwd, tool_input: { command } }), encoding: 'utf8' }).status;
}

it.each([
  'git push origin main',
  'git push -u origin main',
  'git push origin HEAD:main',
  'git push origin HEAD:refs/heads/main',
  'git push origin +main',
  'git -C /repo push origin main',
  'git fetch && git push origin main && echo ok',
])('blocks %s', (command) => {
  expect(run(onBranch, command)).toBe(2);
});

it.each(['git push', 'git push origin', 'git push -u origin HEAD', 'git push --force'])(
  'blocks %s on main only',
  (command) => {
    expect(run(onMain, command)).toBe(2);
    expect(run(onBranch, command)).toBe(0);
  },
);

it.each(['git push -u origin fix/x', 'git push origin main-menu', 'git push origin main:backup', 'git pull origin main'])(
  'allows %s',
  (command) => {
    expect(run(onMain, command)).toBe(0);
  },
);
