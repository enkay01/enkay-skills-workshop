#!/usr/bin/env python3
"""Run a test suite N times, capture timing and flaky tests, compare before/after."""
import argparse
import glob
import json
import os
import statistics
import subprocess
import sys
import time
import xml.etree.ElementTree as ET


def percentile(values, p):
    if not values:
        return None
    vals = sorted(values)
    if len(vals) == 1:
        return round(vals[0], 3)
    k = (len(vals) - 1) * p
    lo = int(k)
    hi = min(lo + 1, len(vals) - 1)
    return round(vals[lo] + (vals[hi] - vals[lo]) * (k - lo), 3)


def parse_junit(paths):
    tests = {}
    for path in paths:
        try:
            root = ET.parse(path).getroot()
        except Exception:
            continue
        for tc in root.iter("testcase"):
            cls = tc.attrib.get("classname", "")
            name = tc.attrib.get("name", "")
            key = f"{cls}::{name}" if cls else name
            if tc.find("failure") is not None or tc.find("error") is not None:
                tests[key] = "failed"
            elif tc.find("skipped") is not None:
                tests[key] = "skipped"
            else:
                tests[key] = "passed"
    return tests


def run_once(cmd, cwd, timeout):
    start = time.monotonic()
    try:
        proc = subprocess.run(
            cmd, shell=True, cwd=cwd, capture_output=True, text=True, timeout=timeout
        )
        output = (proc.stdout or "") + (proc.stderr or "")
        return time.monotonic() - start, proc.returncode, False, output
    except subprocess.TimeoutExpired as exc:
        out = exc.stdout or ""
        err = exc.stderr or ""
        if isinstance(out, bytes):
            out = out.decode(errors="replace")
        if isinstance(err, bytes):
            err = err.decode(errors="replace")
        return time.monotonic() - start, None, True, out + err


def new_junit_files(pattern, cwd, before_ns):
    if not pattern:
        return []
    found = []
    for path in glob.glob(os.path.join(cwd, pattern), recursive=True):
        try:
            if os.path.getmtime(path) >= before_ns / 1e9:
                found.append(path)
        except OSError:
            pass
    return found


def summarize(runs):
    durations = [r["duration_s"] for r in runs]
    passed = sum(1 for r in runs if r["exit_code"] == 0 and not r["timed_out"])
    tests_total = max((r.get("test_cases", 0) for r in runs), default=0)
    seen = {}
    for run in runs:
        for key, status in run.get("tests", {}).items():
            seen.setdefault(key, []).append(status)
    flaky = sorted(
        k for k, states in seen.items() if "passed" in states and "failed" in states
    )
    always_failing = sorted(
        k for k, states in seen.items() if states and all(s == "failed" for s in states)
    )
    return {
        "runs": len(runs),
        "passed_runs": passed,
        "pass_rate_pct": round(100.0 * passed / len(runs), 1) if runs else 0,
        "suite_median_s": round(statistics.median(durations), 3) if durations else None,
        "suite_mean_s": round(statistics.mean(durations), 3) if durations else None,
        "suite_p90_s": percentile(durations, 0.9),
        "suite_min_s": round(min(durations), 3) if durations else None,
        "suite_max_s": round(max(durations), 3) if durations else None,
        "test_cases": tests_total,
        "flaky_tests": flaky,
        "always_failing_tests": always_failing,
    }


def cmd_run(args):
    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    runs = []
    total = args.warmup + args.runs
    for i in range(total):
        warm = i < args.warmup
        label = "warmup" if warm else f"run {i - args.warmup + 1}/{args.runs}"
        before_ns = time.time_ns()
        duration, code, timed_out, output = run_once(args.cmd, args.cwd, args.timeout)
        junit_files = new_junit_files(args.junit_glob, args.cwd, before_ns)
        tests = parse_junit(junit_files) if junit_files else {}
        if warm:
            print(f"[{label}] {duration:.2f}s exit={code}", file=sys.stderr)
            continue
        record = {
            "duration_s": round(duration, 3),
            "exit_code": code,
            "timed_out": timed_out,
            "test_cases": len(tests),
            "failed_tests": sorted(k for k, v in tests.items() if v == "failed"),
            "tests": tests,
            "junit_files": [os.path.relpath(p, args.cwd) for p in junit_files],
        }
        if code != 0 or timed_out:
            record["output_tail"] = output[-4000:]
        runs.append(record)
        print(
            f"[{label}] {duration:.2f}s exit={code} tests={len(tests)} failed={len(record['failed_tests'])}",
            file=sys.stderr,
        )
    summary = summarize(runs)
    payload = {"command": args.cmd, "cwd": os.path.abspath(args.cwd), "summary": summary, "runs": runs}
    with open(args.out, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, indent=2)
    print(json.dumps(summary, indent=2))
    return 0


def fmt(value, suffix=""):
    if value is None:
        return "-"
    if isinstance(value, float):
        return f"{value:g}{suffix}"
    return f"{value}{suffix}"


def change(before, after, pct=False):
    if before in (None, 0) or after is None:
        return "-"
    diff = after - before
    if pct:
        return f"{100.0 * diff / before:+.1f}%"
    return f"{diff:+g}"


def cmd_compare(args):
    with open(args.before, encoding="utf-8") as fh:
        before = json.load(fh)["summary"]
    with open(args.after, encoding="utf-8") as fh:
        after = json.load(fh)["summary"]
    rows = [
        ("Test cases", "test_cases", "", False),
        ("Suite median", "suite_median_s", "s", True),
        ("Suite p90", "suite_p90_s", "s", True),
        ("Suite min", "suite_min_s", "s", True),
        ("Suite max", "suite_max_s", "s", True),
        ("Pass rate", "pass_rate_pct", "%", False),
        ("Flaky tests", "flaky_tests", "", False),
        ("Always failing tests", "always_failing_tests", "", False),
    ]
    print("| Metric | Before | After | Change |")
    print("| --- | --- | --- | --- |")
    for label, key, suffix, is_pct in rows:
        b = before.get(key)
        a = after.get(key)
        if isinstance(b, list):
            b = len(b)
        if isinstance(a, list):
            a = len(a)
        print(
            f"| {label} | {fmt(b, suffix)} | {fmt(a, suffix)} | {change(b, a, pct=is_pct)} |"
        )
    return 0


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="sub", required=True)
    run_p = sub.add_parser("run", help="run the suite N times")
    run_p.add_argument("--cmd", required=True)
    run_p.add_argument("--runs", type=int, default=10)
    run_p.add_argument("--warmup", type=int, default=1)
    run_p.add_argument("--cwd", default=os.getcwd())
    run_p.add_argument("--timeout", type=float, default=None)
    run_p.add_argument("--junit-glob", default=None)
    run_p.add_argument("--out", required=True)
    run_p.set_defaults(func=cmd_run)

    cmp_p = sub.add_parser("compare", help="compare before and after JSON")
    cmp_p.add_argument("before")
    cmp_p.add_argument("after")
    cmp_p.set_defaults(func=cmd_compare)

    args = parser.parse_args()
    raise SystemExit(args.func(args))


if __name__ == "__main__":
    main()
