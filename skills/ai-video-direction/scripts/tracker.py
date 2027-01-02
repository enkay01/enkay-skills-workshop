#!/usr/bin/env python3
"""Persistent project tracker for the ai-video-direction skill."""

from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path

STAGES = [
    "brief",
    "story",
    "look",
    "motion",
    "camera",
    "generate",
    "edit",
    "finish",
]
ACTIVE_STATES = ("interview", "decide", "build", "review")
STAGE_HINTS = {
    "brief": "Interview the user and show a five-line vision card for approval.",
    "story": "Interview the user about structure, then build the beat outline.",
    "look": "Interview the user about style, palette and lighting, then build one style frame.",
    "motion": "Interview the user about cadence, timing and acting, then build a timing plan or motion test.",
    "camera": "Interview the user about framing and movement, then build one shot card.",
    "generate": "Interview the user about input mode and references, then build one draft shot.",
    "edit": "Interview the user about cuts and sound, then build the first assembly.",
    "finish": "Interview the user about fixes and delivery, then build and check the final exports.",
}
TRACKER_REL = Path(".animation") / "tracker.json"
PROGRESS_REL = Path(".animation") / "PROGRESS.md"


class TrackerError(Exception):
    """A user-facing tracker error."""


@dataclass(frozen=True)
class StateChange:
    state: str
    question: str = ""
    deliverable: str = ""
    next_action: str = ""
    stage: str = ""


@dataclass(frozen=True)
class Decision:
    topic: str
    choice: str
    why: str = ""
    stage: str = ""


def now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def tracker_path(root: str | Path) -> Path:
    return Path(root).resolve() / TRACKER_REL


def progress_path(root: str | Path) -> Path:
    return Path(root).resolve() / PROGRESS_REL


def load(root: str | Path) -> dict:
    path = tracker_path(root)
    if not path.exists():
        raise TrackerError(f"No tracker at {path}. Run init first.")
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise TrackerError(f"Tracker is not valid JSON: {exc}") from exc


def save(root: str | Path, data: dict) -> None:
    data["updated"] = now()
    path = tracker_path(root)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    progress_path(root).write_text(render_progress(data), encoding="utf-8")


def add_log(data: dict, kind: str, note: str, stage: str | None = None) -> None:
    data.setdefault("log", []).append(
        {
            "at": now(),
            "kind": kind,
            "stage": stage if stage is not None else data.get("current_stage"),
            "note": note,
        }
    )


def init_tracker(root: str | Path, title: str, goal: str) -> dict:
    path = tracker_path(root)
    if path.exists():
        raise TrackerError(f"Tracker already exists at {path}. Resume it instead of replacing it.")
    stages = {}
    for name in STAGES:
        stages[name] = {
            "status": "pending",
            "deliverable": "",
            "decisions": [],
            "artifacts": [],
            "revisions": [],
        }
    stages[STAGES[0]]["status"] = "interview"
    data = {
        "version": 1,
        "title": title,
        "goal": goal,
        "created": now(),
        "updated": now(),
        "stage_order": list(STAGES),
        "current_stage": STAGES[0],
        "pending": {"type": "interview", "question": None},
        "next_action": STAGE_HINTS[STAGES[0]],
        "open_questions": [],
        "stages": stages,
        "log": [],
    }
    add_log(data, "init", f"Created project: {title}", STAGES[0])
    Path(root).resolve().mkdir(parents=True, exist_ok=True)
    save(root, data)
    return data


def current_stage(data: dict) -> str | None:
    stage = data.get("current_stage")
    return stage if stage in STAGES else None


def require_current(data: dict) -> str:
    stage = current_stage(data)
    if stage is None:
        raise TrackerError("All stages are complete. Reopen a stage to continue.")
    return stage


def stage_index(name: str) -> int:
    if name not in STAGES:
        raise TrackerError(f"Unknown stage {name!r}. Choose one of: {', '.join(STAGES)}")
    return STAGES.index(name)


def default_next_action(state: str, stage: str) -> str:
    if state == "interview":
        return f"Ask the pending {stage} interview question and wait for the answer."
    if state == "decide":
        return "Present two or three options, name a default, and wait for the user's choice."
    if state == "build":
        return f"Build only the approved {stage} deliverable, then show the result."
    if state == "review":
        return f"Show the {stage} result and ask the user to keep and continue, revise, or stop."
    return STAGE_HINTS.get(stage, "")


def set_state(root: str | Path, change: StateChange) -> dict:
    data = load(root)
    active = require_current(data)
    if change.stage and change.stage != active:
        raise TrackerError(f"Only the current stage ({active}) can change state.")
    if change.state not in ACTIVE_STATES:
        raise TrackerError(f"State must be one of: {', '.join(ACTIVE_STATES)}")
    question = change.question
    if change.state in ("interview", "decide") and not question:
        raise TrackerError(f"--question is required when state is {change.state}.")
    if change.state == "build" and question:
        raise TrackerError("--question cannot be set while building. Set interview, decide, or review after the build.")
    if change.state == "review" and not question:
        question = f"Keep this {active} result and continue, revise it, or stop?"
    if change.state in ("interview", "decide", "review"):
        data["pending"] = {"type": change.state, "question": question}
    else:
        data["pending"] = None
    if change.deliverable:
        data["stages"][active]["deliverable"] = change.deliverable
    data["next_action"] = change.next_action or default_next_action(change.state, active)
    data["stages"][active]["status"] = change.state
    detail = question or change.deliverable
    add_log(data, "state", f"Changed to {change.state}: {detail}".strip(), active)
    save(root, data)
    return data


def add_decision(root: str | Path, decision: Decision) -> dict:
    data = load(root)
    target = decision.stage or require_current(data)
    stage_index(target)
    data["stages"][target]["decisions"].append(
        {"at": now(), "topic": decision.topic, "choice": decision.choice, "why": decision.why}
    )
    why = f" ({decision.why})" if decision.why else ""
    add_log(data, "decision", f"{decision.topic}: {decision.choice}{why}", target)
    save(root, data)
    return data


def add_artifact(
    root: str | Path,
    path: str,
    note: str = "",
    stage: str | None = None,
) -> dict:
    data = load(root)
    target = stage or require_current(data)
    stage_index(target)
    data["stages"][target]["artifacts"].append({"at": now(), "path": path, "note": note})
    add_log(data, "artifact", f"{path}" + (f" - {note}" if note else ""), target)
    save(root, data)
    return data


def revise(root: str | Path, note: str, stage: str | None = None) -> dict:
    data = load(root)
    active = require_current(data)
    if stage is not None and stage != active:
        raise TrackerError(f"Only the current stage ({active}) can be revised.")
    if not note:
        raise TrackerError("A revision note is required.")
    data["stages"][active]["revisions"].append({"at": now(), "note": note})
    data["stages"][active]["status"] = "build"
    data["pending"] = None
    data["next_action"] = f"Rebuild only the {active} deliverable to address: {note}"
    add_log(data, "revision", note, active)
    save(root, data)
    return data


def activate_next_stage(data: dict, from_stage: str) -> None:
    next_index = STAGES.index(from_stage) + 1
    for name in STAGES[next_index:]:
        if data["stages"][name]["status"] != "skipped":
            data["current_stage"] = name
            data["stages"][name]["status"] = "interview"
            data["pending"] = {"type": "interview", "question": None}
            data["next_action"] = STAGE_HINTS[name]
            return
    data["current_stage"] = None
    data["pending"] = None
    data["next_action"] = "All stages are complete. Deliver the final files and summarize what changed."


def keep(root: str | Path, note: str = "", stage: str | None = None) -> dict:
    data = load(root)
    active = require_current(data)
    if stage is not None and stage != active:
        raise TrackerError(f"Only the current stage ({active}) can be kept.")
    if data["stages"][active]["status"] != "review":
        raise TrackerError(
            f"Stage {active} is {data['stages'][active]['status']}, not review. Show the result first."
        )
    data["stages"][active]["status"] = "done"
    add_log(data, "keep", note or f"User approved {active}. Continue to the next stage.", active)
    activate_next_stage(data, active)
    save(root, data)
    return data


def skip(root: str | Path, reason: str, stage: str | None = None) -> dict:
    data = load(root)
    active = require_current(data)
    if stage is not None and stage != active:
        raise TrackerError(f"Only the current stage ({active}) can be skipped.")
    if not reason:
        raise TrackerError("A reason is required to skip a stage.")
    data["stages"][active]["status"] = "skipped"
    add_log(data, "skip", reason, active)
    activate_next_stage(data, active)
    save(root, data)
    return data


def reopen(root: str | Path, stage: str, reason: str) -> dict:
    data = load(root)
    target_index = stage_index(stage)
    active = current_stage(data)
    if active is not None and target_index > STAGES.index(active):
        raise TrackerError(f"Cannot reopen future stage {stage}. Complete or skip the current stage first.")
    if not reason:
        raise TrackerError("A reason is required to reopen a stage.")
    data["current_stage"] = stage
    data["stages"][stage]["status"] = "interview"
    for later in STAGES[target_index + 1 :]:
        data["stages"][later]["status"] = "pending"
    data["pending"] = {"type": "interview", "question": None}
    data["next_action"] = f"Revisit the {stage} stage with the user: {reason}"
    add_log(data, "reopen", reason, stage)
    save(root, data)
    return data


def update_open_question(
    root: str | Path,
    add: str | None = None,
    resolve: int | None = None,
) -> dict:
    data = load(root)
    if add:
        data["open_questions"].append(add)
        add_log(data, "open", add)
    if resolve is not None:
        if resolve < 1 or resolve > len(data["open_questions"]):
            raise TrackerError(f"Open question {resolve} does not exist.")
        removed = data["open_questions"].pop(resolve - 1)
        add_log(data, "resolved", removed)
    save(root, data)
    return data


def status_text(data: dict) -> str:
    lines = [f"Project: {data.get('title', 'Untitled')}"]
    if data.get("goal"):
        lines.append(f"Goal: {data['goal']}")
    active = current_stage(data)
    if active is None:
        lines.append("Current stage: complete or paused")
    else:
        index = STAGES.index(active) + 1
        stage = data["stages"][active]
        lines.append(f"Current stage: {index}/{len(STAGES)} {active} [{stage['status']}]")
        if stage.get("deliverable"):
            lines.append(f"Deliverable: {stage['deliverable']}")
    pending = data.get("pending")
    if pending:
        lines.append(f"Pending {pending.get('type')}: {pending.get('question') or 'none'}")
    lines.append(f"Next action: {data.get('next_action', '')}")
    if data.get("open_questions"):
        lines.append("Open questions:")
        for i, question in enumerate(data["open_questions"], 1):
            lines.append(f"  {i}. {question}")
    decisions = []
    for name in STAGES:
        for item in data["stages"][name].get("decisions", []):
            decisions.append(f"{name} | {item['topic']}: {item['choice']}")
    if decisions:
        lines.append("Decisions:")
        lines.extend(f"  - {item}" for item in decisions)
    artifacts = []
    for name in STAGES:
        for item in data["stages"][name].get("artifacts", []):
            artifacts.append(f"{name} | {item['path']}")
    if artifacts:
        lines.append("Artifacts:")
        lines.extend(f"  - {item}" for item in artifacts)
    return "\n".join(lines)


def render_progress(data: dict) -> str:
    lines = [f"# Animation tracker: {data.get('title', 'Untitled')}", ""]
    if data.get("goal"):
        lines += [f"Goal: {data['goal']}", ""]
    active = current_stage(data)
    if active is None:
        lines.append("Current stage: complete or paused")
    else:
        idx = STAGES.index(active) + 1
        lines.append(f"Current stage: {idx}/{len(STAGES)} {active} [{data['stages'][active]['status']}]")
    pending = data.get("pending")
    if pending:
        lines.append(f"Pending {pending.get('type')}: {pending.get('question') or 'none'}")
    lines.append(f"Next action: {data.get('next_action', '')}")
    lines += ["", "## Stages", ""]
    for i, name in enumerate(STAGES, 1):
        stage = data["stages"][name]
        mark = "x" if stage["status"] in ("done", "skipped") else " "
        lines.append(f"- [{mark}] {i}. {name}: {stage['status']}")
        if stage.get("deliverable"):
            lines.append(f"  - Deliverable: {stage['deliverable']}")
        for dec in stage.get("decisions", []):
            why = f" ({dec['why']})" if dec.get("why") else ""
            lines.append(f"  - Decision: {dec['topic']} = {dec['choice']}{why}")
        for art in stage.get("artifacts", []):
            note = f" - {art['note']}" if art.get("note") else ""
            lines.append(f"  - Artifact: {art['path']}{note}")
        for rev in stage.get("revisions", []):
            lines.append(f"  - Revision: {rev['note']}")
    if data.get("open_questions"):
        lines += ["", "## Open questions", ""]
        for i, question in enumerate(data["open_questions"], 1):
            lines.append(f"{i}. {question}")
    lines += ["", "## Recent activity", ""]
    for entry in data.get("log", [])[-12:]:
        stage_part = f"{entry['stage']} | " if entry.get("stage") else ""
        lines.append(f"- {entry['at']} | {stage_part}{entry['kind']}: {entry['note']}")
    lines.append("")
    return "\n".join(lines)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Track an ai-video-direction project.")
    sub = parser.add_subparsers(dest="command", required=True)

    def add_common(p: argparse.ArgumentParser) -> None:
        p.add_argument("--root", default=".", help="Project directory. Defaults to the current directory.")

    p_init = sub.add_parser("init", help="Create a tracker. Refuses to replace an existing one.")
    add_common(p_init)
    p_init.add_argument("--title", required=True)
    p_init.add_argument("--goal", required=True)

    p_status = sub.add_parser("status", help="Show the current stage, pending question and next action.")
    add_common(p_status)
    p_status.add_argument("--json", action="store_true")

    p_set = sub.add_parser("set", help="Set an active stage state and waiting question.")
    add_common(p_set)
    p_set.add_argument("--state", required=True, choices=ACTIVE_STATES)
    p_set.add_argument("--question")
    p_set.add_argument("--deliverable")
    p_set.add_argument("--next-action")
    p_set.add_argument("--stage")

    p_dec = sub.add_parser("decision", help="Record an approved choice.")
    add_common(p_dec)
    p_dec.add_argument("--topic", required=True)
    p_dec.add_argument("--choice", required=True)
    p_dec.add_argument("--why", default="")
    p_dec.add_argument("--stage")

    p_art = sub.add_parser("artifact", help="Record a built file or folder.")
    add_common(p_art)
    p_art.add_argument("--path", required=True)
    p_art.add_argument("--note", default="")
    p_art.add_argument("--stage")

    p_rev = sub.add_parser("revise", help="Record user feedback and return the stage to build.")
    add_common(p_rev)
    p_rev.add_argument("--note", required=True)
    p_rev.add_argument("--stage")

    p_keep = sub.add_parser("keep", help="Approve a reviewed stage and activate the next interview.")
    add_common(p_keep)
    p_keep.add_argument("--note", default="")
    p_keep.add_argument("--stage")

    p_skip = sub.add_parser("skip", help="Skip the current stage only on the user's explicit request.")
    add_common(p_skip)
    p_skip.add_argument("--reason", required=True)
    p_skip.add_argument("--stage")

    p_reopen = sub.add_parser("reopen", help="Return to an earlier stage and reset later stages.")
    add_common(p_reopen)
    p_reopen.add_argument("--stage", required=True)
    p_reopen.add_argument("--reason", required=True)

    p_open = sub.add_parser("open", help="Add or resolve an open question.")
    add_common(p_open)
    group = p_open.add_mutually_exclusive_group(required=True)
    group.add_argument("--add")
    group.add_argument("--resolve", type=int, metavar="NUMBER")
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    try:
        if args.command == "init":
            data = init_tracker(args.root, args.title, args.goal)
            print(status_text(data))
        elif args.command == "status":
            data = load(args.root)
            print(json.dumps(data, indent=2) if args.json else status_text(data))
        elif args.command == "set":
            change = StateChange(
                state=args.state,
                question=args.question or "",
                deliverable=args.deliverable or "",
                next_action=args.next_action or "",
                stage=args.stage or "",
            )
            data = set_state(args.root, change)
            print(status_text(data))
        elif args.command == "decision":
            decision = Decision(
                topic=args.topic,
                choice=args.choice,
                why=args.why,
                stage=args.stage or "",
            )
            data = add_decision(args.root, decision)
            print(status_text(data))
        elif args.command == "artifact":
            data = add_artifact(args.root, args.path, args.note, args.stage)
            print(status_text(data))
        elif args.command == "revise":
            data = revise(args.root, args.note, args.stage)
            print(status_text(data))
        elif args.command == "keep":
            data = keep(args.root, args.note, args.stage)
            print(status_text(data))
        elif args.command == "skip":
            data = skip(args.root, args.reason, args.stage)
            print(status_text(data))
        elif args.command == "reopen":
            data = reopen(args.root, args.stage, args.reason)
            print(status_text(data))
        elif args.command == "open":
            data = update_open_question(args.root, args.add, args.resolve)
            print(status_text(data))
    except TrackerError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
