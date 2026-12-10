import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { expect, it } from 'vitest';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

// Runs evals/lint.py on a copy of .claude/agents/ after edit() has changed it.
function lint(edit: (agents: string) => void = () => {}) {
  const dir = mkdtempSync(join(tmpdir(), 'agent-lint-'));
  cpSync(join(ROOT, '.claude/agents'), join(dir, '.claude/agents'), { recursive: true });
  edit(join(dir, '.claude/agents'));
  return spawnSync('python3', [join(ROOT, 'evals/lint.py')], { cwd: dir, encoding: 'utf8' });
}

function change(file: string, from: string, to: string) {
  writeFileSync(file, readFileSync(file, 'utf8').replace(from, to));
}

it('passes on the agents as committed', () => {
  expect(lint().status).toBe(0);
});

it.each([
  ['a tool is added', (a: string) => change(join(a, 'reviewer.md'), 'tools: Read, Bash', 'tools: Read, Bash, Edit')],
  ['the tools line is removed', (a: string) => change(join(a, 'reviewer.md'), 'tools: Read, Bash\n', '')],
  ['memory is turned on', (a: string) => change(join(a, 'reviewer.md'), 'model: sonnet', 'model: sonnet\nmemory: project')],
  ['an agent has no contract', (a: string) => writeFileSync(join(a, 'x.md'), '---\nname: x\ntools: Read\n---\n')],
])('fails when %s', (_, edit) => {
  expect(lint(edit).status).toBe(1);
});
