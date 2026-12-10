#!/bin/bash
# PreToolUse hook on Bash, Write and Edit: limits of two agents that their `tools` list cannot express.
input=$(cat)
field() { jq -r "$1 // empty" <<<"$input"; }
deny() { echo "$1" >&2; exit 2; }

case "$(field .agent_type):$(field .tool_name)" in
  # reviewer: one plain read-only git command. --output would write a file.
  reviewer:Bash)
    command=$(field .tool_input.command)
    [[ $command =~ ^git\ (diff|log|show|status|blame|ls-files|merge-base)(\ [A-Za-z0-9_./:@^~=,%+-]+)*$ && $command != *--ou* ]] ||
      deny "reviewer runs one read-only git command, without quotes, pipes or redirects: git diff|log|show|status|blame|ls-files|merge-base"
    ;;
  # rules-guide: `memory` gives it Write and Edit for the whole project.
  rules-guide:Write | rules-guide:Edit)
    path=$(field .tool_input.file_path)
    [[ $path == */.claude/agent-memory/rules-guide/* && $path != *..* ]] ||
      deny "rules-guide writes only in .claude/agent-memory/rules-guide/"
    ;;
esac
