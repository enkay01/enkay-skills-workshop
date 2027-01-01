#!/usr/bin/env python3
"""Check and optionally install skills required by the ui-workflow stack.

Default mode inspects ~/.agents/skills/ and this repository's skills/ directory
without making network calls or modifying disk. Pass --install to fetch missing
core external skills (and run scripts/install.sh if a repo-local skill is not
linked yet). Add --optional to include optional external add-ons.

Exit codes:
  0  all required core skills are installed (or installation succeeded)
  2  one or more core skills are missing (check mode)
  1  usage or installation error
"""

import argparse
import json
import os
import pathlib
import shutil
import subprocess
import sys

SCRIPT_DIR = pathlib.Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parent.parent.parent
REPO_SKILLS_DIR = REPO_ROOT / "skills"
AGENTS_SKILLS_DIR = pathlib.Path.home() / ".agents" / "skills"

EXTRA_SKILL_DIRS = [
    pathlib.Path.home() / ".gemini" / "config" / "skills",
    pathlib.Path.home() / ".gemini" / "antigravity" / "skills",
    pathlib.Path.home() / ".claude" / "skills",
    pathlib.Path.home() / ".codex" / "skills",
    pathlib.Path.home() / ".config" / "opencode" / "skills",
]

# Each dependency has:
#   name: directory name expected under ~/.agents/skills/ (or repo skills/)
#   tier: "core" or "optional"
#   kind: "external" or "local-repo"
#   role: concise ownership summary
#   install_cmd: list of argv tokens to install via npx skills (or None for local-repo/manual)
#   note: optional caveat printed in reports
DEPS = [
    {
        "name": "extract-taste",
        "tier": "core",
        "kind": "external",
        "role": "visual token and component extraction",
        "install_cmd": [
            "npx", "--yes", "skills", "add", "ibelick/skills",
            "--skill", "extract-taste", "-g", "-y",
        ],
    },
    {
        "name": "gauntlet-loop",
        "tier": "core",
        "kind": "external",
        "role": "blind build-and-critique prompt for flagship pages",
        "install_cmd": [
            "npx", "--yes", "skills", "add", "robonuggets/gauntlet-loop",
            "--skill", "gauntlet-loop", "-g", "-y",
        ],
    },
    {
        "name": "impeccable",
        "tier": "core",
        "kind": "external",
        "role": "PRODUCT.md/DESIGN.md memory, critique, audit, detector hooks",
        "install_cmd": [
            "npx", "--yes", "skills", "add", "pbakaus/impeccable",
            "--skill", "impeccable", "-g", "-y",
        ],
        "note": "For full interactive harness hook setup, `npx impeccable install` is also supported.",
    },
    {
        "name": "unslop-ui",
        "tier": "core",
        "kind": "local-repo",
        "role": "Operate-mode 30-rule UI cleanup",
        "install_cmd": None,
    },
    {
        "name": "anti-slop-ts",
        "tier": "core",
        "kind": "external",
        "role": "strict TypeScript Oxlint plugin setup",
        "install_cmd": [
            "npx", "--yes", "skills", "add", "dmmulroy/anti-slop",
            "--skill", "install-anti-slop", "--rename", "anti-slop-ts", "-g", "-y",
        ],
        "note": "Renamed on install to avoid colliding with the Python install-anti-slop skill.",
    },
    {
        "name": "converge",
        "tier": "core",
        "kind": "local-repo",
        "role": "periodic worktree entropy reduction (user-invoked)",
        "install_cmd": None,
    },
    {
        "name": "emil-design-eng",
        "tier": "core",
        "kind": "external",
        "role": "motion authoring and interaction polish (emilkowalski/skills)",
        "install_cmd": [
            "npx", "--yes", "skills", "add", "emilkowalski/skills",
            "--skill", "emil-design-eng", "-g", "-y",
        ],
    },
    {
        "name": "improve-animations",
        "tier": "core",
        "kind": "external",
        "role": "existing motion audit and frame-drop fixes (emilkowalski/skills)",
        "install_cmd": [
            "npx", "--yes", "skills", "add", "emilkowalski/skills",
            "--skill", "improve-animations", "-g", "-y",
        ],
    },
    {
        "name": "refine-taste",
        "tier": "optional",
        "kind": "external",
        "role": "iterate or remix a taste/ canvas before locking tokens",
        "install_cmd": [
            "npx", "--yes", "skills", "add", "ibelick/skills",
            "--skill", "refine-taste", "-g", "-y",
        ],
    },
    {
        "name": "design-anti-slop",
        "tier": "optional",
        "kind": "external",
        "role": "optional second post-gen landing-page audit",
        "install_cmd": [
            "npx", "--yes", "skills", "add", "prathameshagrawal/design-anti-slop",
            "--skill", "design-anti-slop", "-g", "-y",
        ],
    },
    {
        "name": "platform-floor",
        "tier": "optional",
        "kind": "external",
        "role": "orthogonal web-platform linter and expectations walk",
        "install_cmd": None,
        "note": "Manual install; no public npx skills package registered.",
    },
    {
        "name": "design-system",
        "tier": "optional",
        "kind": "local-repo",
        "role": "Enkay local HTML design system for Read surfaces and standalone docs",
        "install_cmd": None,
    },
]


def find_skill(name):
    """Return dict with installation locations for a skill name."""
    in_agents = (AGENTS_SKILLS_DIR / name / "SKILL.md").is_file()
    in_repo = (REPO_SKILLS_DIR / name / "SKILL.md").is_file()
    extra_hits = [
        str(d / name)
        for d in EXTRA_SKILL_DIRS
        if (d / name / "SKILL.md").is_file()
    ]
    installed = in_agents or in_repo
    location = None
    if in_agents:
        location = str(AGENTS_SKILLS_DIR / name)
    elif in_repo:
        location = str(REPO_SKILLS_DIR / name)
    elif extra_hits:
        location = extra_hits[0]
        installed = True
    return {
        "installed": installed,
        "in_agents": in_agents,
        "in_repo": in_repo,
        "location": location,
        "extra_locations": extra_hits,
    }


def format_cmd(cmd):
    return " ".join(cmd)


def check_all(filter_names=None):
    results = []
    wanted = set(filter_names) if filter_names else None
    for dep in DEPS:
        if wanted is not None and dep["name"] not in wanted:
            continue
        status = find_skill(dep["name"])
        cmd = dep["install_cmd"]
        if dep["kind"] == "local-repo" and not status["in_agents"]:
            if os.name == "nt":
                install_script = REPO_ROOT / "scripts" / "install.ps1"
                if install_script.is_file():
                    cmd = [
                        "powershell.exe", "-NoProfile", "-ExecutionPolicy", "Bypass",
                        "-File", str(install_script),
                    ]
            else:
                install_script = REPO_ROOT / "scripts" / "install.sh"
                if install_script.is_file():
                    cmd = ["bash", str(install_script)]
        entry = {
            "name": dep["name"],
            "tier": dep["tier"],
            "kind": dep["kind"],
            "role": dep["role"],
            "installed": status["installed"],
            "in_agents": status["in_agents"],
            "in_repo": status["in_repo"],
            "location": status["location"],
            "install_cmd": cmd,
        }
        if dep.get("note"):
            entry["note"] = dep["note"]
        results.append(entry)
    return results


def run_installs(entries, include_optional=False, dry_run=False):
    targets = []
    for item in entries:
        if item["tier"] == "optional" and not include_optional:
            continue
        needs_install = (not item["installed"]) or (
            item["kind"] == "local-repo" and not item["in_agents"]
        )
        if needs_install:
            targets.append(item)

    if not targets:
        print("Nothing to install; all selected dependencies are already present.")
        return 0

    npx_missing = any(
        t["install_cmd"] and t["install_cmd"][0] == "npx" for t in targets
    ) and shutil.which("npx") is None
    if npx_missing and not dry_run:
        print("error: npx is not on PATH; install Node.js before running --install", file=sys.stderr)
        return 1

    ran_local_install = False
    failures = 0
    for item in targets:
        cmd = item["install_cmd"]
        if not cmd:
            print("skip %s: no automated install command (%s)" % (item["name"], item.get("note", "manual install")))
            continue
        if item["kind"] == "local-repo":
            if ran_local_install:
                continue
            ran_local_install = True
        if dry_run:
            print("[dry-run] %s: %s" % (item["name"], format_cmd(cmd)))
            continue
        print("installing %s: %s" % (item["name"], format_cmd(cmd)))
        proc = subprocess.run(cmd)
        if proc.returncode != 0:
            print("failed to install %s (exit %d)" % (item["name"], proc.returncode), file=sys.stderr)
            failures += 1
    return 1 if failures else 0


def print_text_report(entries):
    print("ui-workflow dependency status")
    print("  checked: %s and %s\n" % (AGENTS_SKILLS_DIR, REPO_SKILLS_DIR))
    for tier in ("core", "optional"):
        group = [e for e in entries if e["tier"] == tier]
        if not group:
            continue
        print("%s:" % tier)
        for item in group:
            if item["installed"] and item["in_agents"]:
                state = "ok     "
            elif item["installed"] and item["in_repo"]:
                state = "unlinked"
            else:
                state = "missing"
            loc = item["location"] or "-"
            print("  %-8s %-20s %s" % (state, item["name"], loc))
            if state != "ok     " and item["install_cmd"]:
                print("           install: %s" % format_cmd(item["install_cmd"]))
            if state != "ok     " and item.get("note"):
                print("           note: %s" % item["note"])
        print()

    missing_core = [e["name"] for e in entries if e["tier"] == "core" and not e["installed"]]
    missing_opt = [e["name"] for e in entries if e["tier"] == "optional" and not e["installed"]]
    print(
        "summary: core %d/%d installed, optional %d/%d installed"
        % (
            sum(1 for e in entries if e["tier"] == "core" and e["installed"]),
            sum(1 for e in entries if e["tier"] == "core"),
            sum(1 for e in entries if e["tier"] == "optional" and e["installed"]),
            sum(1 for e in entries if e["tier"] == "optional"),
        )
    )
    if missing_core:
        print("missing core: %s" % ", ".join(missing_core))
        print("run with --install to fetch missing core skills (or --install --dry-run to preview).")
    if missing_opt:
        print("missing optional: %s (add --install --optional if needed)" % ", ".join(missing_opt))


def main():
    ap = argparse.ArgumentParser(description="Check and optionally install ui-workflow dependent skills.")
    ap.add_argument("--install", action="store_true", help="Install missing core skills (add --optional for optional skills).")
    ap.add_argument("--optional", action="store_true", help="Include optional skills when running --install.")
    ap.add_argument("--dry-run", action="store_true", help="Print install commands without executing them.")
    ap.add_argument("--skill", action="append", dest="skills", help="Limit check/install to specific skill name(s).")
    ap.add_argument("--json", action="store_true", help="Emit machine-readable JSON status.")
    args = ap.parse_args()

    known = {d["name"] for d in DEPS}
    if args.skills:
        unknown = [s for s in args.skills if s not in known]
        if unknown:
            ap.error("unknown skill(s): %s (known: %s)" % (", ".join(unknown), ", ".join(sorted(known))))

    entries = check_all(args.skills)

    if args.install:
        rc = run_installs(entries, include_optional=args.optional, dry_run=args.dry_run)
        if rc != 0:
            return rc
        if args.dry_run:
            return 0
        entries = check_all(args.skills)

    if args.json:
        print(json.dumps({
            "agentsSkillsDir": str(AGENTS_SKILLS_DIR),
            "repoSkillsDir": str(REPO_SKILLS_DIR),
            "dependencies": entries,
            "missingCore": [e["name"] for e in entries if e["tier"] == "core" and not e["installed"]],
            "missingOptional": [e["name"] for e in entries if e["tier"] == "optional" and not e["installed"]],
        }, indent=2))
    else:
        print_text_report(entries)

    missing_core = [e for e in entries if e["tier"] == "core" and not e["installed"]]
    return 2 if missing_core else 0


if __name__ == "__main__":
    sys.exit(main())
