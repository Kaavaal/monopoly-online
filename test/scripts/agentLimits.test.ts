import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { expect, it } from 'vitest';

const HOOK = fileURLToPath(new URL('../../.claude/hooks/agent-limits.sh', import.meta.url));

function run(agent_type: string | undefined, tool_name: string, tool_input: object) {
  return spawnSync(HOOK, { input: JSON.stringify({ agent_type, tool_name, tool_input }), encoding: 'utf8' }).status;
}

it.each([
  'git diff origin/main...HEAD',
  'git diff --stat HEAD~2 -- src/lobby',
  'git log --oneline -5',
  'git show HEAD:src/app.ts',
  'git status',
  'git grep -n roomIdOf -- src',
])('reviewer may run %s', (command) => {
  expect(run('reviewer', 'Bash', { command })).toBe(0);
});

it.each([
  'echo x > src/app.ts',
  'sed -i "" s/a/b/ src/app.ts',
  'git checkout -- .',
  'git commit -am x',
  'git diff > out.txt',
  'git diff --output=src/app.ts',
  'git diff "--out"put=src/app.ts',
  'git status && rm -rf src',
  'git status\nrm -rf src',
  'git log $(touch x)',
  'git -c core.pager=touch log',
  'git difftool',
  'git grep -Otouch x',
  'git grep -nOtouch x',
  'git grep --open-files-in-pager=touch x',
  '',
])('reviewer may not run %j', (command) => {
  expect(run('reviewer', 'Bash', { command })).toBe(2);
});

it.each(['Write', 'Edit'])('rules-guide uses %s in its memory only', (tool) => {
  const memory = '/repo/.claude/agent-memory/rules-guide';
  expect(run('rules-guide', tool, { file_path: `${memory}/MEMORY.md` })).toBe(0);
  expect(run('rules-guide', tool, { file_path: '/repo/src/app.ts' })).toBe(2);
  expect(run('rules-guide', tool, { file_path: `${memory}/../../agents/reviewer.md` })).toBe(2);
});

it.each([undefined, 'bug-hunter'])('leaves %s alone', (agent) => {
  expect(run(agent, 'Bash', { command: 'echo x > y' })).toBe(0);
  expect(run(agent, 'Write', { file_path: '/repo/src/app.ts' })).toBe(0);
});
