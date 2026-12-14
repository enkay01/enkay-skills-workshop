#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SKILLS_SRC="$REPO_ROOT/skills"
PRIMARY_DEST="$HOME/.agents/skills"

EXTRA_DESTS=(
  "$HOME/.gemini/config/skills"
  "$HOME/.claude/skills"
  "$HOME/.codex/skills"
  "$HOME/.config/opencode/skills"
)

link_skill() {
  local src="$1"
  local dest="$2"

  if [ -L "$dest" ]; then
    rm -f "$dest"
  elif [ -e "$dest" ]; then
    rm -rf "$dest"
  fi

  ln -s "$src" "$dest"
}

mkdir -p "$PRIMARY_DEST"

installed=0
for skill_dir in "$SKILLS_SRC"/*; do
  [ -d "$skill_dir" ] || continue
  [ -f "$skill_dir/SKILL.md" ] || continue

  name="$(basename "$skill_dir")"
  link_skill "$skill_dir" "$PRIMARY_DEST/$name"

  for extra_dir in "${EXTRA_DESTS[@]}"; do
    if [ -d "$extra_dir" ]; then
      link_skill "$PRIMARY_DEST/$name" "$extra_dir/$name"
    fi
  done

  echo "installed $name -> $PRIMARY_DEST/$name"
  installed=$((installed + 1))
done

# Put the mockup CLI on PATH so the mockup skills work from any project.
MOCKUP_BIN="$REPO_ROOT/tools/mockup-studio/dist/cli.js"
if [ -d "$HOME/.local/bin" ]; then
  ln -sf "$MOCKUP_BIN" "$HOME/.local/bin/mockup"
  if [ -f "$MOCKUP_BIN" ]; then
    echo "linked mockup -> $HOME/.local/bin/mockup"
  else
    echo "linked mockup -> $HOME/.local/bin/mockup (build it first: npm --prefix tools/mockup-studio run build)"
  fi
fi

echo "Done. Installed $installed skill(s)."
