#!/usr/bin/env python3
"""Council swarm board helper.

Creates a swarm directory, renders the board from the member entries, reports
the consensus verdict for the latest round, and removes swarms when they are
done or abandoned.

    swarm.py init <slug> --request TEXT --member NAME [--member NAME ...]
    swarm.py render <slug>
    swarm.py status <slug> [--round N]
    swarm.py clean <slug> [--dry-run]
    swarm.py sweep [--older-than 7d] [--dry-run]

Swarms live outside the project so they never dirty a repository:

    ~/.local/share/opencode/swarm/<project>-<hash>/<slug>/

Set COUNCIL_SWARM_HOME to put them somewhere else.
"""

from __future__ import annotations

import argparse
import hashlib
import math
import os
import re
import shutil
import sys
import time
from datetime import timedelta
from pathlib import Path

BOARD_NAME = "board.md"
ENTRIES_DIR = "entries"
PROPOSAL_NAME = "proposal.md"
CONCLUSION_NAME = "conclusion.md"
ROSTER_NAME = "roster.md"
SWARM_HOME_ENV = "COUNCIL_SWARM_HOME"

SCORE_RE = re.compile(r"^score:[ \t]*([1-5])\b", re.IGNORECASE | re.MULTILINE)
SECTION_RE = re.compile(
    r"^##[ \t]*(position|reasoning|concerns|alternative)[ \t]*$", re.IGNORECASE | re.MULTILINE
)
ENTRY_RE = re.compile(r"^r(?P<round>\d+)-(?P<member>.+)\.md$")
MEMBER_RE = re.compile(r"^member:[ \t]*(.+)$", re.IGNORECASE | re.MULTILINE)
AGE_RE = re.compile(r"^(?P<value>\d+(?:\.\d+)?)[ \t]*(?P<unit>[dhm]?)$", re.IGNORECASE)


def swarm_home() -> Path:
    """Where every swarm lives, outside any project directory."""
    override = os.environ.get(SWARM_HOME_ENV)
    if override:
        return Path(override).expanduser()
    return Path.home() / ".local" / "share" / "opencode" / "swarm"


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
    """Pull the score, member name, and sections out of one entry file."""
    text = path.read_text(encoding="utf-8")
    match = ENTRY_RE.match(path.name)
    if not match:
        raise SystemExit(f"bad entry filename: {path.name}")

    score_match = SCORE_RE.search(text)
    score = int(score_match.group(1)) if score_match else None

    member_match = MEMBER_RE.search(text)
    member = member_match.group(1).strip() if member_match else match.group("member")

    sections: dict[str, list[str]] = {}
    matches = list(SECTION_RE.finditer(text))
    for index, found in enumerate(matches):
        start = found.end()
        end = matches[index + 1].start() if index + 1 < len(matches) else len(text)
        body = text[start:end].strip()
        sections[found.group(1).lower()] = body

    return {
        "member": member,
        "round": int(match.group("round")),
        "score": score,
        "position": sections.get("position", "").strip(),
        "reasoning": sections.get("reasoning", "").strip(),
        "concerns": sections.get("concerns", "").strip(),
        "alternative": sections.get("alternative", "").strip(),
        "path": path,
    }


def load_entries(directory: Path) -> list[dict]:
    entries = []
    for path in sorted(directory.glob("r*.md")):
        entries.append(parse_entry(path))
    return entries


def group_by_round(entries: list[dict]) -> dict[int, list[dict]]:
    rounds: dict[int, list[dict]] = {}
    for entry in entries:
        rounds.setdefault(entry["round"], []).append(entry)
    return rounds


def council_size(rounds: dict[int, list[dict]], roster: list[str]) -> int:
    """How big the council is.

    The roster the orchestrator declared wins, so the two thirds threshold
    stays stable even while members are still answering. Without a roster,
    fall back to the members seen so far.
    """
    if roster:
        return len(roster)
    members = set()
    for entries in rounds.values():
        for entry in entries:
            members.add(entry["member"])
    return len(members)


def verdict(members: list[dict], council: int) -> dict:
    """Apply the council's consensus rule to one round.

    A round can only conclude when every council member has answered, so the
    two thirds threshold is measured against the whole council rather than
    against whoever happened to reply.
    """
    total = council or len(members)
    scored = [m for m in members if m["score"] is not None]
    blocking = [m for m in scored if m["score"] <= 2]
    strong = [m for m in scored if m["score"] >= 4]
    soft = [m for m in scored if m["score"] == 3]
    threshold = math.ceil(2 * total / 3)

    if not members:
        state = "no-entries"
    elif len(scored) < total:
        state = "incomplete"
    elif blocking:
        state = "blocked"
    elif len(strong) >= threshold:
        state = "converged"
    else:
        state = "undecided"

    return {
        "state": state,
        "blocking": blocking,
        "strong": strong,
        "soft": soft,
        "threshold": threshold,
        "total": total,
        "answered": len(scored),
        "missing": [m for m in members if m["score"] is None],
        "absent": total - len(members),
    }


def detect_deadlock(rounds: dict[int, list[dict]], roster: list[str]) -> bool:
    """True when the last two rounds scored identically and someone blocks."""
    if len(rounds) < 2:
        return False
    ordered = sorted(rounds)
    last, previous = rounds[ordered[-1]], rounds[ordered[-2]]
    if len(last) != len(previous):
        return False
    council = council_size(rounds, roster)
    if verdict(last, council)["state"] != "blocked":
        return False
    last_scores = sorted((m["member"], m["score"]) for m in last)
    previous_scores = sorted((m["member"], m["score"]) for m in previous)
    return last_scores == previous_scores


def summarise(text: str, limit: int = 90) -> str:
    """Shorten a section for the scores table so the board stays compact."""
    if not text:
        return "none"
    bullets = [line.strip().lstrip("-*").strip() for line in text.splitlines() if line.strip()]
    if not bullets:
        return "none"
    first = bullets[0]
    if len(bullets) > 1:
        first = f"{first} (+{len(bullets) - 1} more)"
    if len(first) > limit:
        first = first[: limit - 1].rstrip() + "\u2026"
    return first.replace("|", "\\|")


def read_roster(directory: Path) -> list[str]:
    """Read the council roster the orchestrator declared at setup."""
    text = read_sidecar(directory, ROSTER_NAME)
    members = []
    for line in text.splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        line = line.lstrip("-*").strip()
        if line:
            members.append(line)
    return members


def read_sidecar(directory: Path, name: str) -> str:
    path = directory / name
    if not path.exists():
        return ""
    return path.read_text(encoding="utf-8").strip()


def read_conclusion(directory: Path) -> dict:
    """Read the recommendation, reason, and dissent the orchestrator wrote.

    Each field starts with its name followed by a colon. Any lines that follow
    before the next field name continue the same field.
    """
    text = read_sidecar(directory, CONCLUSION_NAME)
    out: dict[str, list[str]] = {}
    current = None
    for line in text.splitlines():
        found = re.match(r"^(recommendation|reason|dissent):[ \t]*(.*)$", line, re.IGNORECASE)
        if found:
            current = found.group(1).lower()
            out.setdefault(current, [])
            if found.group(2).strip():
                out[current].append(found.group(2).strip())
        elif current and line.strip():
            out[current].append(line.strip())
    return {key: " ".join(lines) for key, lines in out.items()}


def render(slug: str, directory: Path) -> str:
    rounds = group_by_round(load_entries(directory / ENTRIES_DIR))
    roster = read_roster(directory)
    council = council_size(rounds, roster)
    lines = [f"# Swarm board: {slug}", ""]

    request = read_sidecar(directory, "request.md")
    if request:
        lines += [f"Request: {request}", ""]

    latest = max(rounds) if rounds else None
    status = "no consensus"
    if latest is not None:
        status = {
            "converged": "consensus",
            "blocked": "blocked",
            "undecided": "undecided",
            "incomplete": "waiting on members",
            "no-entries": "no entries",
        }[verdict(rounds[latest], council)["state"]]

    round_note = f"Round: {latest}" if latest is not None else "Round: none"
    lines += [round_note, f"Status: {status}", ""]

    proposal = read_sidecar(directory, PROPOSAL_NAME)
    if proposal:
        lines += ["Proposal:", "", proposal, ""]

    if roster:
        lines += ["Council: " + ", ".join(roster), ""]

    lines += ["## Scores", ""]
    if latest is not None:
        result = verdict(rounds[latest], council)
        lines += ["| Member | Score | Blocking | Concerns |", "| --- | --- | --- | --- |"]
        for member in sorted(rounds[latest], key=lambda m: m["member"]):
            score = member["score"] if member["score"] is not None else "none"
            blocking = "yes" if member["score"] is not None and member["score"] <= 2 else "no"
            concerns = summarise(member["concerns"])
            lines.append(f"| {member['member']} | {score} | {blocking} | {concerns} |")
        lines += [
            "",
            f"Tally: {len(result['blocking'])} blocking, {len(result['strong'])} in favour, "
            f"{len(result['soft'])} outvoteable. "
            f"Two thirds in favour needs {result['threshold']} of {result['total']}.",
        ]
        if result["absent"] > 0:
            lines.append(f"Waiting on {result['absent']} member(s).")
    else:
        lines.append("No entries yet.")
    lines.append("")

    lines += ["## Entries", ""]
    ordered_rounds = sorted(rounds)
    for round_number in ordered_rounds:
        members = sorted(rounds[round_number], key=lambda m: m["member"])
        if round_number != latest:
            scores = ", ".join(
                f"{m['member']} {m['score'] if m['score'] is not None else 'none'}" for m in members
            )
            lines.append(f"Round {round_number}: {scores}")
            lines.append("")
            continue
        for member in members:
            lines.append(f"### {member['member']}, round {round_number}")
            lines.append("")
            for label, value in (
                ("Position", member["position"]),
                ("Reasoning", member["reasoning"]),
                ("Concerns", member["concerns"]),
                ("Alternative", member["alternative"]),
            ):
                if value:
                    lines.append(f"{label}:")
                    lines.append("")
                    lines.extend(value.splitlines())
                    lines.append("")
            score = member["score"] if member["score"] is not None else "none"
            lines.append(f"Score: {score}")
            lines.append("")

    conclusion = read_conclusion(directory)
    lines += ["## Conclusion", ""]
    lines.append(f"Recommendation: {conclusion.get('recommendation', 'pending')}")
    lines.append(f"Reason: {conclusion.get('reason', 'pending')}")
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
        (directory / "request.md").write_text(args.request.strip() + "\n", encoding="utf-8")
    if args.member:
        (directory / ROSTER_NAME).write_text("\n".join(args.member) + "\n", encoding="utf-8")
    if args.force or not (directory / BOARD_NAME).exists():
        (directory / BOARD_NAME).write_text(f"# Swarm board: {args.slug}\n", encoding="utf-8")
    print(directory)
    return 0


def cmd_render(args: argparse.Namespace) -> int:
    directory = find_swarm(args.slug)
    print(render(args.slug, directory))
    return 0


def cmd_status(args: argparse.Namespace) -> int:
    directory = find_swarm(args.slug)
    rounds = group_by_round(load_entries(directory / ENTRIES_DIR))
    if not rounds:
        print("no entries")
        return 0
    council = council_size(rounds, read_roster(directory))
    target = args.round if args.round is not None else max(rounds)
    if target not in rounds:
        print(f"no entries for round {target}")
        return 1
    result = verdict(rounds[target], council)
    print(f"round: {target}")
    print(f"state: {result['state']}")
    for member in sorted(rounds[target], key=lambda m: m["member"]):
        score = member["score"] if member["score"] is not None else "none"
        print(f"  {member['member']}: {score}")
    print(f"two thirds needs {result['threshold']} of {result['total']}")
    if result["blocking"]:
        print("blocking: " + ", ".join(m["member"] for m in result["blocking"]))
    if result["soft"]:
        print("outvoteable: " + ", ".join(m["member"] for m in result["soft"]))
    if result["absent"] > 0:
        print(f"awaiting {result['absent']} member(s)")
    if detect_deadlock(rounds, read_roster(directory)):
        print("deadlock: yes, scores did not move and a member is blocking")
    return 0


def cmd_clean(args: argparse.Namespace) -> int:
    """Print the conclusion, then delete the swarm."""
    directory = find_swarm(args.slug)
    conclusion = read_conclusion(directory)
    if conclusion:
        print(f"conclusion for {args.slug}:")
        for field in ("recommendation", "reason", "dissent"):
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
    init.add_argument("--member", action="append", default=[], help="council member name, repeat for each")
    init.add_argument("--force", action="store_true")
    init.set_defaults(func=cmd_init)

    renderer = sub.add_parser("render", help="rebuild the board from the entries")
    renderer.add_argument("slug")
    renderer.set_defaults(func=cmd_render)

    status = sub.add_parser("status", help="report the consensus verdict")
    status.add_argument("slug")
    status.add_argument("--round", type=int, default=None)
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
