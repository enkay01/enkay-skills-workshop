#!/usr/bin/env python3
"""Measure CI wall time and failure rate over the last N days."""
import argparse
import datetime as dt
import json
import os
import shutil
import subprocess
import sys
import urllib.request


def parse_ts(value):
    if value is None:
        return None
    if isinstance(value, (int, float)):
        return dt.datetime.fromtimestamp(value / 1000.0 if value > 1e11 else value, tz=dt.timezone.utc)
    return dt.datetime.fromisoformat(str(value).replace("Z", "+00:00"))


def percentile(values, p):
    if not values:
        return None
    vals = sorted(values)
    k = (len(vals) - 1) * p
    lo = int(k)
    hi = min(lo + 1, len(vals) - 1)
    return round(vals[lo] + (vals[hi] - vals[lo]) * (k - lo), 2)


def detect_provider(root, requested):
    if requested and requested != "auto":
        return requested
    if os.path.isdir(os.path.join(root, ".github", "workflows")):
        for _, _, files in os.walk(os.path.join(root, ".github", "workflows")):
            if any(f.endswith((".yml", ".yaml")) for f in files):
                return "github"
    if os.path.exists(os.path.join(root, "vercel.json")) or os.path.isdir(
        os.path.join(root, ".vercel")
    ):
        return "vercel"
    return "none"


def summarize_github(runs, since):
    completed = [
        r
        for r in runs
        if r.get("conclusion") not in (None, "") and r.get("createdAt")
        and parse_ts(r["createdAt"]) >= since
    ]
    successes = [r for r in completed if r["conclusion"] == "success"]
    failures = [
        r
        for r in completed
        if r["conclusion"] in ("failure", "timed_out", "startup_failure")
    ]
    finished = [r for r in completed if r["conclusion"] != "cancelled"]
    durations = [
        (parse_ts(r["updatedAt"]) - parse_ts(r["createdAt"])).total_seconds()
        for r in successes
        if r.get("updatedAt")
    ]
    failure_durations = [
        (parse_ts(r["updatedAt"]) - parse_ts(r["createdAt"])).total_seconds()
        for r in failures
        if r.get("updatedAt")
    ]
    by_sha = {}
    for r in completed:
        by_sha.setdefault((r.get("workflowName"), r.get("headSha")), []).append(r)
    no_good = []
    for r in failures:
        siblings = sorted(
            by_sha.get((r.get("workflowName"), r.get("headSha")), []),
            key=lambda x: parse_ts(x["createdAt"]),
        )
        later_success = any(
            s["conclusion"] == "success"
            and parse_ts(s["createdAt"]) > parse_ts(r["createdAt"])
            for s in siblings
        )
        if later_success:
            no_good.append(
                {
                    "run_id": r.get("databaseId"),
                    "workflow": r.get("workflowName"),
                    "head_sha": r.get("headSha"),
                    "conclusion": r.get("conclusion"),
                    "created_at": r.get("createdAt"),
                    "url": r.get("url"),
                    "reason": "same workflow and commit passed on a later run",
                }
            )
    failure_rate = round(100.0 * len(failures) / len(finished), 1) if finished else 0
    no_good_rate = round(100.0 * len(no_good) / len(finished), 1) if finished else 0
    return {
        "provider": "github",
        "window_days": round((dt.datetime.now(dt.timezone.utc) - since).days, 1),
        "runs_total": len(completed),
        "runs_success": len(successes),
        "runs_failed": len(failures),
        "runs_cancelled": len(completed) - len(finished),
        "failure_rate_pct": failure_rate,
        "no_good_failure_candidates": len(no_good),
        "no_good_failure_rate_pct": no_good_rate,
        "wall_median_s": percentile(durations, 0.5),
        "wall_p90_s": percentile(durations, 0.9),
        "failed_wall_median_s": percentile(failure_durations, 0.5),
        "no_good_failures": no_good,
        "note": "Read failed logs to classify failures not caught by same-commit reruns.",
    }


def github(args, since):
    gh = shutil.which("gh")
    if not gh:
        raise RuntimeError("gh CLI is not installed")
    fields = "databaseId,workflowName,headSha,headBranch,event,status,conclusion,createdAt,updatedAt,url"
    cmd = [gh, "run", "list", "--limit", "500", "--json", fields]
    if args.repo:
        cmd += ["--repo", args.repo]
    proc = subprocess.run(cmd, capture_output=True, text=True, cwd=args.cwd)
    if proc.returncode != 0:
        raise RuntimeError(proc.stderr.strip() or proc.stdout.strip() or "gh run list failed")
    runs = json.loads(proc.stdout or "[]")
    summary = summarize_github(runs, since)
    if runs and runs[-1].get("createdAt"):
        oldest = parse_ts(runs[-1]["createdAt"])
        summary["oldest_run_in_window"] = oldest.isoformat()
        summary["limit_reached"] = oldest > since and len(runs) >= 500
    return summary


def vercel(args, since):
    token = os.environ.get("VERCEL_TOKEN")
    if not token:
        return {
            "provider": "vercel",
            "note": "Set VERCEL_TOKEN to query deployments, or inspect with vercel ls and vercel inspect.",
        }
    url = f"https://api.vercel.com/v6/deployments?limit=100&since={int(since.timestamp() * 1000)}"
    if args.vercel_project:
        url += f"&projectId={args.vercel_project}"
    req = urllib.request.Request(url, headers={"Authorization": f"Bearer {token}"})
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            payload = json.loads(resp.read().decode())
    except Exception as exc:
        raise RuntimeError(f"Vercel API failed: {exc}")
    deployments = payload.get("deployments", [])
    done = [d for d in deployments if d.get("state") in ("READY", "ERROR", "CANCELED")]
    ready = [d for d in done if d.get("state") == "READY"]
    error = [d for d in done if d.get("state") == "ERROR"]
    finished = [d for d in done if d.get("state") != "CANCELED"]
    durations = [
        (d["ready"] - d["created"]) / 1000.0 for d in ready if d.get("ready") and d.get("created")
    ]
    by_sha = {}
    for d in done:
        sha = (d.get("meta") or {}).get("githubCommitSha")
        if sha:
            by_sha.setdefault(sha, []).append(d)
    no_good = []
    for d in error:
        sha = (d.get("meta") or {}).get("githubCommitSha")
        if sha and any(
            s.get("state") == "READY" and s.get("created", 0) > d.get("created", 0)
            for s in by_sha.get(sha, [])
        ):
            no_good.append({"url": d.get("url"), "sha": sha, "reason": "same commit deployed later"})
    return {
        "provider": "vercel",
        "runs_total": len(done),
        "runs_success": len(ready),
        "runs_failed": len(error),
        "failure_rate_pct": round(100.0 * len(error) / len(finished), 1) if finished else 0,
        "no_good_failure_candidates": len(no_good),
        "wall_median_s": percentile(durations, 0.5),
        "wall_p90_s": percentile(durations, 0.9),
        "no_good_failures": no_good,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cwd", default=os.getcwd())
    parser.add_argument("--repo", default=None, help="owner/name for gh")
    parser.add_argument("--provider", choices=["auto", "github", "vercel", "none"], default="auto")
    parser.add_argument("--days", type=int, default=30)
    parser.add_argument("--vercel-project", default=None)
    parser.add_argument("--out", default=None)
    args = parser.parse_args()
    provider = detect_provider(args.cwd, args.provider)
    since = dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=args.days)
    if provider == "none":
        result = {
            "provider": "none",
            "note": "No CI detected. Skip GitHub Actions and Vercel inspection; use session_audit.py for the 30-day history audit.",
        }
    elif provider == "github":
        try:
            result = github(args, since)
        except Exception as exc:
            print(f"error: {exc}", file=sys.stderr)
            return 1
    else:
        try:
            result = vercel(args, since)
        except Exception as exc:
            print(f"error: {exc}", file=sys.stderr)
            return 1
    if args.out:
        os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
        with open(args.out, "w", encoding="utf-8") as fh:
            json.dump(result, fh, indent=2)
    print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
