#!/bin/bash
# PreToolUse hook on Bash: stops a direct push to main. Branch protection on GitHub is the real lock.
input=$(cat)
command=$(jq -r '.tool_input.command' <<<"$input")
branch=$(git -C "$(jq -r '.cwd' <<<"$input")" branch --show-current 2>/dev/null)
push='git( -C [^ ]+)? push'

# main named as the target, or no target at all while standing on main
if grep -qE "$push [^;&|]*(origin |:|refs/heads/)\+?main([ ;&|\"')]|$)" <<<"$command" ||
  { [ "$branch" = main ] && grep -qE "$push( -[^ ;&|]+)*( origin)?( HEAD)?( -[^ ;&|]+)* *([;&|]|$)" <<<"$command"; }; then
  echo "Push to main is blocked. Push a named branch and open a pull request: git push -u origin <branch>" >&2
  exit 2
fi
