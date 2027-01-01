#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

case "$(uname -s)" in
  MINGW*|MSYS*|CYGWIN*)
    exec powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$(cygpath -w "$REPO_ROOT/scripts/install.ps1")"
    ;;
esac

SKILLS_SRC="$REPO_ROOT/skills"
DESIGN_SYSTEM_SRC="$REPO_ROOT/design-system"
PRIMARY_DEST="$HOME/.agents/skills"

EXTRA_DESTS=(
  "$HOME/.gemini/config/skills"
  "$HOME/.gemini/antigravity/skills"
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
if [ -d "$HOME/.codex" ]; then mkdir -p "$HOME/.codex/skills"; fi
if [ -d "$HOME/.config/opencode" ]; then mkdir -p "$HOME/.config/opencode/skills"; fi
if [ -d "$HOME/.gemini" ]; then
  mkdir -p "$HOME/.gemini/config/skills" "$HOME/.gemini/antigravity/skills"
fi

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

install_design_system() {
  local dest="$HOME/.agents/design-system"
  if [ ! -d "$DESIGN_SYSTEM_SRC" ]; then
    echo "missing design system source at $DESIGN_SYSTEM_SRC" >&2
    exit 1
  fi
  link_skill "$DESIGN_SYSTEM_SRC" "$dest"
  echo "linked design-system -> $dest"
}

design_instruction_block() {
  local design_url="file://$HOME/.agents/design-system"
  cat <<'EOF' | sed "s#__DESIGN_URL__#$design_url#g"
<!-- enkay-design-system:start -->
## HTML design system

Before writing or editing any HTML document, read `~/.agents/design-system/STYLE.md` and `~/.agents/design-system/BANS.md`.
Use the tokens in `~/.agents/design-system/tokens.css` and the components in `~/.agents/design-system/components.css` (snippets in `components/`); never invent colours, type, spacing, radii, shadows or motion.
Documents opened from `file://` link both files by absolute URL: `<link rel="stylesheet" href="__DESIGN_URL__/tokens.css">` and `<link rel="stylesheet" href="__DESIGN_URL__/components.css">`.
Documents served over HTTP, including local dashboards and dev servers, link same-origin paths instead: `<link rel="stylesheet" href="/design/tokens.css">` and `<link rel="stylesheet" href="/design/components.css">`. Run `python3 ~/.agents/design-system/serve.py [root]` to serve a folder with the `/design/` route. If a page must work both ways, put the `/design/` links after the `file://` links; the duplicate rules are harmless.
Dark is the default. Put `data-theme="light"` on `<html>` for long-form tutorials; keep `data-theme="dark"` on any hero band inside a light page.
For copy buttons, include `<script src="__DESIGN_URL__/copy.js" defer></script>` from file pages, or `<script src="/design/copy.js" defer></script>` from HTTP pages.
After writing or editing, run `python3 ~/.agents/skills/ui-workflow/scripts/design_lint.py <file-or-folder>` on every HTML file and every app stylesheet; it must exit 0. Fix findings, or suppress a line with a reason written beside it.
<!-- enkay-design-system:end -->
EOF
}

upsert_instructions() {
  local file="$1"
  local dir
  dir="$(dirname "$file")"
  if [ ! -d "$dir" ]; then
    return 0
  fi
  python3 - "$file" "$BLOCK_FILE" <<'PY'
import pathlib
import sys

target = pathlib.Path(sys.argv[1])
block = pathlib.Path(sys.argv[2]).read_text(encoding="utf-8").strip("\n")
start = "<!-- enkay-design-system:start -->"
end = "<!-- enkay-design-system:end -->"

text = target.read_text(encoding="utf-8") if target.exists() else ""
if start in text and end in text:
    s = text.index(start)
    e = text.index(end, s) + len(end)
    new = text[:s] + block + text[e:]
else:
    prefix = text.rstrip("\n")
    new = (prefix + "\n\n" if prefix else "") + block + "\n"

if new != text:
    target.write_text(new, encoding="utf-8")
    print(f"wrote design rules -> {target}")
else:
    print(f"design rules current -> {target}")
PY
}

install_design_system

mkdir -p "$HOME/.agents"
BLOCK_FILE="$(mktemp)"
trap 'rm -f "$BLOCK_FILE"' EXIT
design_instruction_block > "$BLOCK_FILE"

upsert_instructions "$HOME/.agents/AGENTS.md"
upsert_instructions "$HOME/.config/opencode/AGENTS.md"
upsert_instructions "$HOME/.codex/AGENTS.md"
upsert_instructions "$HOME/.gemini/AGENTS.md"
upsert_instructions "$HOME/.gemini/GEMINI.md"

echo "Done. Installed $installed skill(s) and the design system."
