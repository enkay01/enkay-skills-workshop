#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

if [ -n "$(git status --porcelain)" ]; then
  msg="${MSG:-}"
  if [ -z "$msg" ] && [ -t 0 ]; then
    read -r -p "Commit message [chore: update skills]: " msg
  fi
  msg="${msg:-chore: update skills}"

  git add -A
  git commit -m "$msg"
fi

branch="$(git rev-parse --abbrev-ref HEAD)"
if git rev-parse --abbrev-ref --symbolic-full-name '@{u}' >/dev/null 2>&1; then
  git push
else
  git push -u origin "$branch"
fi

"$REPO_ROOT/scripts/install.sh"
