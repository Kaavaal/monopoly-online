#!/usr/bin/env python3
"""Lint of .claude/agents/ against the contract below. No model, no tokens. Run from the repo root."""
import sys
from pathlib import Path

# What each agent may use. A new agent without a line here fails: its tools are a decision, not a default.
EXPECTED_TOOLS = {
    "reviewer": {"Read", "Bash"},
    "bug-hunter": {"Read", "Write", "Bash"},
    "migration-writer": {"Read", "Glob", "Write"},
    "rules-guide": {"Read", "Grep", "Glob", "Write", "Edit"},
    "issue-worker": {"Read", "Glob", "Grep", "Edit", "Write", "Bash"},
}

failed = False
seen = set()
for path in sorted(Path(".claude/agents").rglob("*.md")):
    lines = path.read_text(encoding="utf-8").splitlines()
    end = lines.index("---", 1) if lines and lines[0] == "---" and "---" in lines[1:] else 0
    fm = dict(line.split(":", 1) for line in lines[1:end] if ":" in line)
    fm = {k.strip(): v.strip() for k, v in fm.items()}
    name = fm.get("name", path.stem)
    seen.add(name)
    # No tools line means every tool; memory adds Read, Write and Edit on its own.
    tools = {t.strip() for t in fm.get("tools", "*").split(",") if t.strip()}
    if fm.get("memory"):
        tools |= {"Read", "Write", "Edit"}
    expected = EXPECTED_TOOLS.get(name)
    if expected is None:
        print(f"✗ {name}: not in EXPECTED_TOOLS, add its contract")
    elif tools != expected:
        print(f"✗ {name}: tools {sorted(tools)}, contract {sorted(expected)}")
    else:
        print(f"✓ {name}")
        continue
    failed = True

for name in sorted(EXPECTED_TOOLS.keys() - seen):
    print(f"✗ {name}: in EXPECTED_TOOLS, but no agent file")
    failed = True
sys.exit(1 if failed else 0)
