#!/usr/bin/env python3
"""Self-test the unit-purge scripts without network access."""
import json
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))


def merged_env(updates):
    env = dict(os.environ)
    for key, value in updates.items():
        for existing in [k for k in env if k.upper() == key.upper()]:
            del env[existing]
        env[key] = value
    return env


def run(cmd, env=None, cwd=None):
    proc = subprocess.run(cmd, capture_output=True, text=True, env=env, cwd=cwd)
    if proc.returncode != 0:
        raise SystemExit(
            f"command failed ({proc.returncode}): {' '.join(cmd)}\n{proc.stdout}\n{proc.stderr}"
        )
    return proc.stdout


def main():
    tmp = tempfile.mkdtemp(prefix="unit-purge-selftest-")
    try:
        counter = os.path.join(tmp, "count")
        junit = os.path.join(tmp, "junit.xml")
        suite = os.path.join(tmp, "suite.py")
        with open(suite, "w", encoding="utf-8") as fh:
            fh.write(
                "import os, time\n"
                "p = %r\n"
                "n = int(open(p).read()) if os.path.exists(p) else 0\n"
                "n += 1\n"
                "open(p, 'w').write(str(n))\n"
                "flaky = (n %% 2 == 0)\n"
                "xml = f'''<?xml version=\"1.0\"?><testsuite tests=\"2\">"
                "<testcase classname=\"a\" name=\"stable\"/>"
                "<testcase classname=\"a\" name=\"flaky\">{\'<failure/>\' if flaky else \'\'}</testcase>"
                "</testsuite>'''\n"
                "open(%r, 'w').write(xml)\n"
                "import sys\n"
                "sys.exit(1 if flaky else 0)\n" % (counter, junit)
            )
        before = os.path.join(tmp, "before.json")
        after = os.path.join(tmp, "after.json")
        base = os.path.join(HERE, "baseline.py")
        run(
            [
                sys.executable, base, "run",
                "--runs", "3", "--warmup", "0",
                "--cmd", f"{sys.executable} {suite}",
                "--junit-glob", "junit.xml",
                "--cwd", tmp, "--out", before,
            ]
        )
        data = json.load(open(before, encoding="utf-8"))
        summary = data["summary"]
        assert summary["runs"] == 3, summary
        assert summary["test_cases"] == 2, summary
        assert summary["flaky_tests"] == ["a::flaky"], summary
        assert summary["passed_runs"] == 2, summary
        run(
            [
                sys.executable, base, "run",
                "--runs", "3", "--warmup", "0",
                "--cmd", f'"{sys.executable}" -c pass',
                "--cwd", tmp, "--out", after,
            ]
        )
        table = run([sys.executable, base, "compare", before, after])
        assert "| Test cases | 2 | 0 | -2 |" in table, table
        assert "Flaky tests" in table, table

        no_ci_root = os.path.join(tmp, "repo")
        os.makedirs(no_ci_root)
        ci_out = os.path.join(tmp, "ci.json")
        run(
            [
                sys.executable, os.path.join(HERE, "ci_baseline.py"),
                "--cwd", no_ci_root, "--out", ci_out,
            ]
        )
        ci = json.load(open(ci_out, encoding="utf-8"))
        assert ci["provider"] == "none", ci

        gh_repo = os.path.join(tmp, "gh-repo")
        os.makedirs(os.path.join(gh_repo, ".github", "workflows"))
        open(os.path.join(gh_repo, ".github", "workflows", "ci.yml"), "w").write("name: ci\n")
        fake_bin = os.path.join(tmp, "bin")
        os.makedirs(fake_bin)
        gh_body = (
            "import json, datetime\n"
            "now = datetime.datetime.now(datetime.timezone.utc)\n"
            "def iso(m): return (now - datetime.timedelta(minutes=m)).isoformat().replace('+00:00','Z')\n"
            "runs = [\n"
            " {'databaseId':1,'workflowName':'ci','headSha':'abc','conclusion':'failure','createdAt':iso(30),'updatedAt':iso(20),'url':'u1'},\n"
            " {'databaseId':2,'workflowName':'ci','headSha':'abc','conclusion':'success','createdAt':iso(15),'updatedAt':iso(13),'url':'u2'},\n"
            " {'databaseId':3,'workflowName':'ci','headSha':'def','conclusion':'success','createdAt':iso(10),'updatedAt':iso(8),'url':'u3'},\n"
            "]\n"
            "print(json.dumps(runs))\n"
        )
        if os.name == "nt":
            gh_script = os.path.join(fake_bin, "gh.py")
            with open(gh_script, "w", encoding="utf-8") as fh:
                fh.write(gh_body)
            fake_gh = os.path.join(fake_bin, "gh.cmd")
            with open(fake_gh, "w", encoding="utf-8") as fh:
                fh.write(f'@echo off\r\n"{sys.executable}" "{gh_script}" %*\r\n')
        else:
            fake_gh = os.path.join(fake_bin, "gh")
            with open(fake_gh, "w", encoding="utf-8") as fh:
                fh.write("#!/usr/bin/env python3\n" + gh_body)
            os.chmod(fake_gh, 0o755)
        gh_ci_out = os.path.join(tmp, "gh-ci.json")
        path_key = next((k for k in os.environ if k.upper() == "PATH"), "PATH")
        env_gh = merged_env({path_key: fake_bin + os.pathsep + os.environ.get(path_key, "")})
        run(
            [
                sys.executable, os.path.join(HERE, "ci_baseline.py"),
                "--cwd", gh_repo, "--out", gh_ci_out,
            ],
            env=env_gh,
        )
        gh_ci = json.load(open(gh_ci_out, encoding="utf-8"))
        assert gh_ci["provider"] == "github", gh_ci
        assert gh_ci["runs_total"] == 3, gh_ci
        assert gh_ci["runs_failed"] == 1, gh_ci
        assert gh_ci["no_good_failure_candidates"] == 1, gh_ci
        assert gh_ci["wall_median_s"] == 120.0, gh_ci

        fake_home = os.path.join(tmp, "home")
        proj = os.path.join(fake_home, ".claude", "projects", "demo")
        os.makedirs(proj)
        session_file = os.path.join(proj, "s1.jsonl")
        lines = [
            {
                "type": "assistant",
                "cwd": no_ci_root,
                "sessionId": "s1",
                "timestamp": "2026-12-29T10:00:00Z",
                "message": {
                    "content": [
                        {
                            "type": "tool_result",
                            "content": "FAIL src/a.test.ts > rejects empty name\nAssertionError: expected true to be false",
                        }
                    ]
                },
            },
            {
                "type": "assistant",
                "cwd": no_ci_root,
                "sessionId": "s1",
                "timestamp": "2026-12-29T10:01:00Z",
                "message": {
                    "content": [
                        {
                            "type": "tool_use",
                            "name": "Edit",
                            "input": {"file_path": "src/a.ts", "old_string": "x", "new_string": "y"},
                        }
                    ]
                },
            },
        ]
        with open(session_file, "w", encoding="utf-8") as fh:
            for line in lines:
                fh.write(json.dumps(line) + "\n")
        hist_out = os.path.join(tmp, "history.json")
        env_updates = {"HOME": fake_home}
        if os.name == "nt":
            env_updates["USERPROFILE"] = fake_home
        env = merged_env(env_updates)
        run(
            [
                sys.executable, os.path.join(HERE, "session_audit.py"),
                "--days", "30", "--cwd", no_ci_root, "--out", hist_out,
            ],
            env=env,
        )
        hist = json.load(open(hist_out, encoding="utf-8"))
        assert hist["candidate_count"] == 1, hist
        cand = hist["candidates"][0]
        assert cand["failed_tests"], cand
        assert cand["edits_after"] == ["src/a.ts"], cand

        print("unit-purge selftest passed: baseline, compare, GitHub CI summary, no-CI detect, session audit")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
