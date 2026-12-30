#!/usr/bin/env python3
"""Scan local agent session history for test failures followed by fixes."""
import argparse
import datetime as dt
import glob
import json
import os
import re
import sqlite3
import sys

FAILURE_RE = re.compile(
    r"(?im)(?:^(?:FAILED|FAIL)\b.*$|^\s*(?:✗|×)\s+.*$|\bAssertionError\b|"
    r"\b\d+\s+failed\b|\bTests?:\s+[^\n]*\d+\s+failed\b|test result: FAILED|"
    r"\bpanicked at\b)"
)
TEST_NAME_RE = re.compile(
    r"(?m)^(?:FAILED\s+\S+::|FAIL\s+\S+|\s*(?:✗|×)\s+|\s*-\s+)([^\n]+)$"
)
EDIT_TOOL_RE = re.compile(r"(edit|write|patch|replace|apply_patch)", re.I)


def parse_json(text):
    try:
        return json.loads(text)
    except Exception:
        return None


def extract_failed_tests(text):
    names = []
    for m in TEST_NAME_RE.finditer(text or ""):
        name = re.split(r"\s+[-–]\s+|\s+\(", m.group(1).strip())[0].strip()
        if name and name not in names and len(name) < 200:
            names.append(name)
    for m in re.finditer(r"\bFAILED\s+(\S+)", text or ""):
        name = m.group(1).strip()
        if name not in names and len(name) < 200:
            names.append(name)
    return names[:5]


def failure_snippet(text):
    match = FAILURE_RE.search(text or "")
    if not match:
        return None
    start = max(0, match.start() - 120)
    end = min(len(text), match.end() + 500)
    snippet = text[start:end].strip()
    return snippet[:700]


def events_to_candidates(source, session_id, title, directory, path, events):
    failure_event = None
    for ev in events:
        text = ev.get("text", "")
        if not failure_event and FAILURE_RE.search(text):
            failure_event = {
                "ts": ev.get("ts"),
                "snippet": failure_snippet(text),
                "failed_tests": extract_failed_tests(text),
            }
    if not failure_event:
        return None
    edits = []
    seen = set()
    for ev in events:
        if ev.get("ts") is not None and failure_event.get("ts") is not None:
            if ev["ts"] < failure_event["ts"]:
                continue
        for f in ev.get("edits", []):
            if f and f not in seen:
                seen.add(f)
                edits.append(f)
    return {
        "source": source,
        "session_id": session_id,
        "title": title,
        "directory": directory,
        "path": path,
        "failure_at": failure_event.get("ts"),
        "failure_snippet": failure_event.get("snippet"),
        "failed_tests": failure_event.get("failed_tests", []),
        "edits_after": edits[:20],
    }


def match_cwd(directory, repo, all_repos):
    if all_repos or not directory or not repo:
        return all_repos or not repo
    try:
        return os.path.realpath(directory) == os.path.realpath(repo)
    except Exception:
        return directory == repo


def scan_opencode(args, since_dt, repo):
    candidates = []
    db_path = os.environ.get(
        "OPENCODE_DB", os.path.expanduser("~/.local/share/opencode/opencode.db")
    )
    if os.path.exists(db_path):
        try:
            conn = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
            conn.row_factory = sqlite3.Row
            since_ms = int(since_dt.timestamp() * 1000)
            rows = conn.execute(
                "select id, directory, title, time_created from session where time_updated >= ? order by time_updated desc",
                (since_ms,),
            ).fetchall()
            for row in rows:
                if not match_cwd(row["directory"], repo, args.all):
                    continue
                parts = conn.execute(
                    "select time_created, data from part where session_id=? order by time_created",
                    (row["id"],),
                ).fetchall()
                events = []
                for part in parts:
                    data = parse_json(part["data"])
                    if not isinstance(data, dict):
                        continue
                    typ = data.get("type")
                    if typ == "text":
                        events.append({"ts": part["time_created"], "text": data.get("text", ""), "edits": []})
                    elif typ == "tool":
                        tool = str(data.get("tool", ""))
                        state = data.get("state") or {}
                        inp = state.get("input") or {}
                        output = str(state.get("output", "") or "")
                        text = output
                        if isinstance(inp, dict):
                            text += "\n" + str(inp.get("command", ""))
                            text += "\n" + str(inp.get("filePath", inp.get("file_path", "")))
                        edits = []
                        if EDIT_TOOL_RE.search(tool) and isinstance(inp, dict):
                            for key in ("filePath", "file_path", "path"):
                                if inp.get(key):
                                    edits.append(str(inp[key]))
                        if tool.lower() in ("bash", "shell") and isinstance(inp, dict):
                            cmd = str(inp.get("command", ""))
                            if "git commit" in cmd or "apply_patch" in cmd:
                                edits.append("bash:" + cmd[:80])
                        events.append({"ts": part["time_created"], "text": text, "edits": edits})
                cand = events_to_candidates(
                    "opencode",
                    row["id"],
                    row["title"],
                    row["directory"],
                    db_path,
                    events,
                )
                if cand:
                    candidates.append(cand)
            conn.close()
        except Exception as exc:
            print(f"warning: opencode db scan failed: {exc}", file=sys.stderr)
    old_root = os.path.expanduser("~/.local/share/opencode/storage")
    if os.path.isdir(old_root):
        grouped = {}
        for path in glob.glob(os.path.join(old_root, "part", "*", "*.json")):
            try:
                if os.path.getmtime(path) < since_dt.timestamp():
                    continue
                data = parse_json(open(path, encoding="utf-8").read())
                if not isinstance(data, dict):
                    continue
                sid = data.get("sessionID") or data.get("session_id") or os.path.basename(os.path.dirname(path))
                grouped.setdefault(sid, []).append((os.path.getmtime(path), data, path))
            except Exception:
                continue
        for sid, parts in grouped.items():
            events = []
            for ts, data, _ in sorted(parts):
                typ = data.get("type")
                if typ == "text":
                    events.append({"ts": ts, "text": data.get("text", ""), "edits": []})
                elif typ == "tool":
                    inp = data.get("state", {}).get("input", {}) or {}
                    tool = str(data.get("tool", ""))
                    text = str(data.get("state", {}).get("output", "") or "")
                    edits = []
                    if EDIT_TOOL_RE.search(tool) and isinstance(inp, dict):
                        for key in ("filePath", "file_path", "path"):
                            if inp.get(key):
                                edits.append(str(inp[key]))
                    events.append({"ts": ts, "text": text, "edits": edits})
            cand = events_to_candidates("opencode-json", sid, "", None, old_root, events)
            if cand:
                candidates.append(cand)
    return candidates


def scan_jsonl(source, files, since_dt, repo, args):
    candidates = []
    for path in files:
        try:
            if os.path.getmtime(path) < since_dt.timestamp():
                continue
            events = []
            directory = None
            title = ""
            session_id = os.path.splitext(os.path.basename(path))[0]
            with open(path, encoding="utf-8", errors="replace") as fh:
                for line in fh:
                    line = line.strip()
                    if not line:
                        continue
                    obj = parse_json(line)
                    if not isinstance(obj, dict):
                        continue
                    if obj.get("cwd") and not directory:
                        directory = obj["cwd"]
                    if obj.get("sessionId"):
                        session_id = obj["sessionId"]
                    ts = None
                    if obj.get("timestamp"):
                        try:
                            ts = dt.datetime.fromisoformat(
                                str(obj["timestamp"]).replace("Z", "+00:00")
                            ).timestamp()
                        except Exception:
                            ts = None
                    if obj.get("type") == "summary" and obj.get("summary"):
                        title = str(obj["summary"])[:120]
                    msg = obj.get("message") if isinstance(obj.get("message"), dict) else obj
                    content = msg.get("content") if isinstance(msg, dict) else None
                    pieces = content if isinstance(content, list) else []
                    if isinstance(content, str):
                        events.append({"ts": ts, "text": content, "edits": []})
                    for piece in pieces:
                        if not isinstance(piece, dict):
                            continue
                        ptype = piece.get("type")
                        if ptype == "text":
                            events.append({"ts": ts, "text": str(piece.get("text", "")), "edits": []})
                        elif ptype == "tool_use":
                            name = str(piece.get("name", ""))
                            inp = piece.get("input") or {}
                            text = json.dumps(inp)[:2000]
                            edits = []
                            if EDIT_TOOL_RE.search(name) and isinstance(inp, dict):
                                for key in ("file_path", "filePath", "path"):
                                    if inp.get(key):
                                        edits.append(str(inp[key]))
                            events.append({"ts": ts, "text": text, "edits": edits})
                        elif ptype == "tool_result":
                            c = piece.get("content", "")
                            if isinstance(c, list):
                                c = "\n".join(
                                    str(x.get("text", "")) if isinstance(x, dict) else str(x)
                                    for x in c
                                )
                            events.append({"ts": ts, "text": str(c), "edits": []})
                    # Codex rollout lines carry payload objects with commands/output.
                    payload = obj.get("payload") if isinstance(obj.get("payload"), dict) else None
                    if payload:
                        ptype = payload.get("type")
                        if ptype in ("function_call", "function_call_output", "custom_tool_call", "custom_tool_call_output", "agent_message"):
                            text = json.dumps(payload)[:4000]
                            edits = []
                            name = str(payload.get("name", ""))
                            if EDIT_TOOL_RE.search(name):
                                edits.append("codex:" + name)
                            events.append({"ts": ts, "text": text, "edits": edits})
            if not match_cwd(directory, repo, args.all):
                continue
            cand = events_to_candidates(source, session_id, title, directory, path, events)
            if cand:
                candidates.append(cand)
        except Exception as exc:
            print(f"warning: could not read {path}: {exc}", file=sys.stderr)
    return candidates


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--days", type=int, default=30)
    parser.add_argument("--cwd", default=os.getcwd())
    parser.add_argument("--all", action="store_true", help="include sessions from every project")
    parser.add_argument("--out", default=None)
    parser.add_argument("--limit", type=int, default=50)
    args = parser.parse_args()
    since_dt = dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=args.days)
    repo = os.path.realpath(args.cwd)
    candidates = []
    candidates += scan_opencode(args, since_dt, repo)
    claude_files = [
        p
        for p in glob.glob(os.path.expanduser("~/.claude/projects/*/*.jsonl"))
        if os.path.getmtime(p) >= since_dt.timestamp()
    ]
    candidates += scan_jsonl("claude", claude_files, since_dt, repo, args)
    codex_root = os.path.expanduser("~/.codex/sessions")
    codex_files = []
    if os.path.isdir(codex_root):
        for root, _, files in os.walk(codex_root):
            for name in files:
                if name.endswith(".jsonl"):
                    codex_files.append(os.path.join(root, name))
    codex_files = [p for p in codex_files if os.path.getmtime(p) >= since_dt.timestamp()]
    candidates += scan_jsonl("codex", codex_files, since_dt, repo, args)
    candidates.sort(key=lambda c: c.get("failure_at") or 0, reverse=True)
    candidates = candidates[: args.limit]
    result = {
        "cwd": repo,
        "days": args.days,
        "all_projects": args.all,
        "candidate_count": len(candidates),
        "candidates": candidates,
    }
    if args.out:
        os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
        with open(args.out, "w", encoding="utf-8") as fh:
            json.dump(result, fh, indent=2)
    if not candidates:
        print(f"No test-failure-then-edit sessions found for {repo} in the last {args.days} days.")
    else:
        print(f"{len(candidates)} candidate session(s) found. Confirm each one against its evidence.")
        for c in candidates:
            tests = ", ".join(c["failed_tests"]) if c["failed_tests"] else "test failure in output"
            print(f"- [{c['source']}] {c['session_id']}: {tests}; edits after: {len(c['edits_after'])}")
            print(f"  {c['path']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
