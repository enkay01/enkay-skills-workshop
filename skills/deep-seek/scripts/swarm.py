#!/usr/bin/env python3
"""Deep-seek swarm board helper.

Creates a swarm directory, renders the board from the agent entries and the
orchestrator notes, reports how many agents have answered, and removes swarms
when they are done or abandoned.

    swarm.py init <slug> --request TEXT --agent NAME [--agent NAME ...]
    swarm.py render <slug>
    swarm.py status <slug>
    swarm.py clean <slug> [--dry-run]
    swarm.py sweep [--older-than 7d] [--dry-run]

Swarms live outside the project so they never dirty a repository:

    ~/.local/share/opencode/deep-seek/<project>-<hash>/<slug>/

Set DEEP_SEEK_SWARM_HOME to put them somewhere else.
"""

from __future__ import annotations

import argparse
import hashlib
import os
import re
import shutil
import sys
import time
from datetime import timedelta
from pathlib import Path

BOARD_NAME = "board.md"
ENTRIES_DIR = "entries"
AGENTS_NAME = "agents.md"
REQUEST_NAME = "request.md"
BASELINE_NAME = "baseline.md"
SEEDS_NAME = "seeds.md"
TRIAGE_NAME = "triage.md"
CONCLUSION_NAME = "conclusion.md"
SWARM_HOME_ENV = "DEEP_SEEK_SWARM_HOME"

AGENT_RE = re.compile(r"^agent:[ \t]*(.+)$", re.IGNORECASE | re.MULTILINE)
SEED_RE = re.compile(r"^seed:[ \t]*(.+)$", re.IGNORECASE | re.MULTILINE)
STATUS_RE = re.compile(r"^status:[ \t]*(found|partial|empty)\b", re.IGNORECASE | re.MULTILINE)
CLAIM_RE = re.compile(r"^[ \t]*-[ \t]*Claim:", re.IGNORECASE | re.MULTILINE)
SECTION_RE = re.compile(r"^##[ \t]*(findings|dead ends|leads)[ \t]*$", re.IGNORECASE | re.MULTILINE)
AGE_RE = re.compile(r"^(?P<value>\d+(?:\.\d+)?)[ \t]*(?P<unit>[dhm]?)$", re.IGNORECASE)


def swarm_home() -> Path:
    """Where every swarm lives, outside any project directory."""
    override = os.environ.get(SWARM_HOME_ENV)
    if override:
        return Path(override).expanduser()
    return Path.home() / ".local" / "share" / "opencode" / "deep-seek"


def project_root(base: Path | None = None) -> Path:
    """The directory a swarm belongs to: the git root, or the current directory."""
    here = (base or Path.cwd()).resolve()
    for candidate in [here, *here.parents]:
        if (candidate / ".git").exists():
            return candidate
    return here


def project_key(root: Path) -> str:
    """A readable, collision-free folder name for one project directory."""
    digest = hashlib.sha256(str(root).encode("utf-8")).hexdigest()[:8]
    name = re.sub(r"[^a-z0-9]+", "-", root.name.lower()).strip("-") or "project"
    return f"{name}-{digest}"


def swarm_dir(slug: str, base: Path | None = None) -> Path:
    return swarm_home() / project_key(project_root(base)) / slug


def candidate_roots(base: Path | None = None) -> list[Path]:
    here = (base or Path.cwd()).resolve()
    roots: list[Path] = []
    for candidate in [project_root(here), here, *here.parents]:
        if candidate not in roots:
            roots.append(candidate)
    return roots


def find_swarm(slug: str, base: Path | None = None) -> Path:
    """Locate a swarm, trying the project root first so subdirectories work."""
    for root in candidate_roots(base):
        target = swarm_home() / project_key(root) / slug
        if target.is_dir():
            return target
    raise SystemExit(f"swarm not found: {slug} (looked under {swarm_home()})")


def parse_entry(path: Path) -> dict:
    """Pull the metadata and sections out of one agent entry file."""
    text = path.read_text(encoding="utf-8")
    agent_match = AGENT_RE.search(text)
    seed_match = SEED_RE.search(text)
    status_match = STATUS_RE.search(text)
    claims = len(CLAIM_RE.findall(text))

    sections: dict[str, str] = {}
    matches = list(SECTION_RE.finditer(text))
    for index, found in enumerate(matches):
        start = found.end()
        end = matches[index + 1].start() if index + 1 < len(matches) else len(text)
        sections[found.group(1).lower()] = text[start:end].strip()

    return {
        "agent": agent_match.group(1).strip() if agent_match else path.stem,
        "seed": seed_match.group(1).strip() if seed_match else "unspecified",
        "status": status_match.group(1).lower() if status_match else ("found" if claims else "empty"),
        "claims": claims,
        "text": text.strip(),
        "path": path,
    }


def load_entries(directory: Path) -> list[dict]:
    folder = directory / ENTRIES_DIR
    if not folder.is_dir():
        return []
    return [parse_entry(path) for path in sorted(folder.glob("*.md"))]


def read_sidecar(directory: Path, name: str) -> str:
    path = directory / name
    if not path.exists():
        return ""
    return path.read_text(encoding="utf-8").strip()


def read_agents(directory: Path) -> list[str]:
    """Read the agent roster the orchestrator declared at setup."""
    text = read_sidecar(directory, AGENTS_NAME)
    agents = []
    for line in text.splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        line = line.lstrip("-*").strip()
        if line:
            agents.append(line)
    return agents


def read_conclusion(directory: Path) -> dict:
    """Read the final answer, evidence and dissent written by the orchestrator."""
    text = read_sidecar(directory, CONCLUSION_NAME)
    out: dict[str, list[str]] = {}
    current = None
    for line in text.splitlines():
        found = re.match(r"^(answer|evidence|dissent):[ \t]*(.*)$", line, re.IGNORECASE)
        if found:
            current = found.group(1).lower()
            out.setdefault(current, [])
            if found.group(2).strip():
                out[current].append(found.group(2).strip())
        elif current and line.strip():
            out[current].append(line.strip())
    return {key: " ".join(lines) for key, lines in out.items()}


def progress(directory: Path) -> dict:
    entries = load_entries(directory)
    roster = read_agents(directory)
    answered = {entry["agent"] for entry in entries}
    missing = [agent for agent in roster if agent not in answered]
    return {
        "entries": entries,
        "roster": roster,
        "answered": len(answered),
        "total": len(roster) or len(entries),
        "missing": missing,
        "claims": sum(entry["claims"] for entry in entries),
        "empty": sum(1 for entry in entries if entry["status"] == "empty"),
    }


def render(slug: str, directory: Path) -> str:
    info = progress(directory)
    lines = [f"# Deep-seek board: {slug}", ""]

    request = read_sidecar(directory, REQUEST_NAME)
    if request:
        lines += [f"Request: {request}", ""]

    lines += [
        f"Progress: {info['answered']} of {info['total']} agents answered, "
        f"{info['claims']} {'claim' if info['claims'] == 1 else 'claims'}, "
        f"{info['empty']} {'empty search' if info['empty'] == 1 else 'empty searches'}",
        "",
    ]

    baseline = read_sidecar(directory, BASELINE_NAME)
    lines += ["## Baseline", "", baseline or "Pending.", ""]

    seeds = read_sidecar(directory, SEEDS_NAME)
    lines += ["## Seeds", "", seeds or "Pending.", ""]

    triage = read_sidecar(directory, TRIAGE_NAME)
    lines += ["## Triage", "", triage or "Pending.", ""]

    lines += ["## Entries", ""]
    if info["entries"]:
        for entry in info["entries"]:
            lines.append(f"### {entry['agent']}")
            lines.append("")
            lines.append(f"Seed: {entry['seed']}")
            label = "claim" if entry["claims"] == 1 else "claims"
            lines.append(f"Status: {entry['status']} ({entry['claims']} {label})")
            lines.append("")
            lines.append(entry["text"])
            lines.append("")
    else:
        lines += ["No entries yet.", ""]

    conclusion = read_conclusion(directory)
    lines += ["## Conclusion", ""]
    lines.append(f"Answer: {conclusion.get('answer', 'pending')}")
    lines.append(f"Evidence: {conclusion.get('evidence', 'pending')}")
    lines.append(f"Dissent: {conclusion.get('dissent', 'pending')}")
    lines.append("")

    text = "\n".join(lines)
    (directory / BOARD_NAME).write_text(text, encoding="utf-8")
    return text


def parse_age(text: str) -> timedelta:
    """Turn an age like 7d, 12h, or 30m into a duration. A bare number is days."""
    found = AGE_RE.match(text.strip())
    if not found:
        raise SystemExit(f"bad age: {text} (use a number, or a number with d, h, or m)")
    value = float(found.group("value"))
    unit = (found.group("unit") or "d").lower()
    return timedelta(seconds=value * {"d": 86400, "h": 3600, "m": 60}[unit])


def last_activity(directory: Path) -> float:
    """The newest modification time anywhere inside a swarm."""
    newest = directory.stat().st_mtime
    for path in directory.rglob("*"):
        try:
            newest = max(newest, path.stat().st_mtime)
        except OSError:
            continue
    return newest


def iter_swarms(home: Path):
    """Yield every swarm directory under the swarm home."""
    if not home.is_dir():
        return
    for project in sorted(home.iterdir()):
        if not project.is_dir():
            continue
        for swarm in sorted(project.iterdir()):
            if swarm.is_dir():
                yield project, swarm


def remove_swarm(directory: Path, dry_run: bool) -> None:
    if dry_run:
        print(f"would remove {directory}")
        return
    shutil.rmtree(directory)
    print(f"removed {directory}")
    project = directory.parent
    if project.is_dir() and not any(project.iterdir()):
        project.rmdir()


def cmd_init(args: argparse.Namespace) -> int:
    directory = swarm_dir(args.slug)
    if directory.exists() and not args.force:
        print(f"swarm already exists: {directory}")
        return 1
    (directory / ENTRIES_DIR).mkdir(parents=True, exist_ok=True)
    if args.request:
        (directory / REQUEST_NAME).write_text(args.request.strip() + "\n", encoding="utf-8")
    if args.agent:
        (directory / AGENTS_NAME).write_text("\n".join(args.agent) + "\n", encoding="utf-8")
    render(args.slug, directory)
    print(directory)
    return 0


def cmd_render(args: argparse.Namespace) -> int:
    directory = find_swarm(args.slug)
    print(render(args.slug, directory))
    return 0


def cmd_status(args: argparse.Namespace) -> int:
    directory = find_swarm(args.slug)
    info = progress(directory)
    print(f"agents: {info['total']}")
    print(f"answered: {info['answered']}")
    if info["missing"]:
        print("missing: " + ", ".join(info["missing"]))
    print(f"claims: {info['claims']}")
    print(f"empty: {info['empty']}")
    for entry in info["entries"]:
        label = "claim" if entry["claims"] == 1 else "claims"
        print(f"  {entry['agent']}: {entry['status']}, {entry['claims']} {label}, seed: {entry['seed']}")
    return 0


def cmd_clean(args: argparse.Namespace) -> int:
    """Print the conclusion, then delete the swarm."""
    directory = find_swarm(args.slug)
    conclusion = read_conclusion(directory)
    if conclusion:
        print(f"conclusion for {args.slug}:")
        for field in ("answer", "evidence", "dissent"):
            if conclusion.get(field):
                print(f"  {field.capitalize()}: {conclusion[field]}")
    else:
        print(f"conclusion for {args.slug}: none recorded")
    remove_swarm(directory, args.dry_run)
    return 0


def cmd_sweep(args: argparse.Namespace) -> int:
    """Delete swarms nobody has touched for a while."""
    home = swarm_home()
    cutoff = time.time() - parse_age(args.older_than).total_seconds()
    removed = 0
    for project, swarm in iter_swarms(home):
        try:
            if last_activity(swarm) > cutoff:
                continue
        except OSError:
            continue
        remove_swarm(swarm, args.dry_run)
        removed += 1
    if not args.dry_run:
        for project in sorted(home.iterdir()) if home.is_dir() else []:
            if project.is_dir() and not any(project.iterdir()):
                project.rmdir()
    print(f"swept {removed} swarm(s) older than {args.older_than}")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)

    init = sub.add_parser("init", help="create a swarm directory")
    init.add_argument("slug")
    init.add_argument("--request", default="")
    init.add_argument("--agent", action="append", default=[], help="agent name, repeat for each")
    init.add_argument("--force", action="store_true")
    init.set_defaults(func=cmd_init)

    renderer = sub.add_parser("render", help="rebuild the board from the entries")
    renderer.add_argument("slug")
    renderer.set_defaults(func=cmd_render)

    status = sub.add_parser("status", help="report how many agents have answered")
    status.add_argument("slug")
    status.set_defaults(func=cmd_status)

    clean = sub.add_parser("clean", help="print the conclusion, then delete one swarm")
    clean.add_argument("slug")
    clean.add_argument("--dry-run", action="store_true")
    clean.set_defaults(func=cmd_clean)

    sweep = sub.add_parser("sweep", help="delete swarms nobody has touched for a while")
    sweep.add_argument("--older-than", default="7d", help="age such as 7d, 12h, or 30m")
    sweep.add_argument("--dry-run", action="store_true")
    sweep.set_defaults(func=cmd_sweep)

    args = parser.parse_args()
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
