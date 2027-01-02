import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path

import tracker


class TrackerTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        tracker.init_tracker(self.root, "Milo jumps", "A 12 second vertical clip for social.")

    def tearDown(self):
        self.tmp.cleanup()

    def load(self):
        return tracker.load(self.root)

    def change(self, state, **kwargs):
        return tracker.set_state(self.root, tracker.StateChange(state=state, **kwargs))

    def decide(self, topic, choice, why="", stage=None):
        return tracker.add_decision(
            self.root, tracker.Decision(topic=topic, choice=choice, why=why, stage=stage)
        )

    def test_init_creates_tracker_and_progress(self):
        data = self.load()
        self.assertEqual(data["title"], "Milo jumps")
        self.assertEqual(data["current_stage"], "brief")
        self.assertEqual(data["stages"]["brief"]["status"], "interview")
        self.assertEqual(data["stages"]["story"]["status"], "pending")
        self.assertTrue((self.root / ".animation" / "PROGRESS.md").exists())

    def test_init_refuses_to_overwrite(self):
        with self.assertRaises(tracker.TrackerError):
            tracker.init_tracker(self.root, "Again", "Overwrite attempt")

    def test_set_decide_requires_question(self):
        with self.assertRaises(tracker.TrackerError):
            self.change("decide")
        data = self.change("decide", question="Which format fits?")
        self.assertEqual(data["stages"]["brief"]["status"], "decide")
        self.assertEqual(data["pending"], {"type": "decide", "question": "Which format fits?"})

    def test_build_clears_pending_and_question_is_rejected(self):
        with self.assertRaises(tracker.TrackerError):
            self.change("build", question="Still asking?")
        data = self.change("build", deliverable="Vision card")
        self.assertIsNone(data["pending"])
        self.assertEqual(data["stages"]["brief"]["deliverable"], "Vision card")

    def test_review_defaults_question(self):
        data = self.change("review", deliverable="Vision card")
        self.assertEqual(data["pending"]["type"], "review")
        self.assertIn("revise", data["pending"]["question"])

    def test_decision_and_artifact_are_recorded(self):
        self.change("decide", question="Which format?")
        self.decide("Format", "9:16", "Phone first")
        tracker.add_artifact(self.root, ".animation/artifacts/brief/vision.md", "Vision card")
        data = self.load()
        self.assertEqual(data["stages"]["brief"]["decisions"][0]["choice"], "9:16")
        self.assertEqual(data["stages"]["brief"]["artifacts"][0]["path"], ".animation/artifacts/brief/vision.md")
        progress = (self.root / ".animation" / "PROGRESS.md").read_text(encoding="utf-8")
        self.assertIn("Format = 9:16", progress)
        self.assertIn("Vision card", progress)

    def test_revise_returns_to_build_and_logs_note(self):
        self.change("review", deliverable="Vision card")
        data = tracker.revise(self.root, "Make it shorter and funnier")
        self.assertEqual(data["stages"]["brief"]["status"], "build")
        self.assertIsNone(data["pending"])
        self.assertEqual(data["stages"]["brief"]["revisions"][0]["note"], "Make it shorter and funnier")

    def test_keep_requires_review_state(self):
        self.change("decide", question="Pick one")
        with self.assertRaises(tracker.TrackerError):
            tracker.keep(self.root)
        self.change("review", deliverable="Vision card")
        data = tracker.keep(self.root, "Looks right")
        self.assertEqual(data["stages"]["brief"]["status"], "done")
        self.assertEqual(data["current_stage"], "story")
        self.assertEqual(data["stages"]["story"]["status"], "interview")

    def test_skip_advances_and_logs_reason(self):
        data = tracker.skip(self.root, "User only wants a single still frame")
        self.assertEqual(data["stages"]["brief"]["status"], "skipped")
        self.assertEqual(data["current_stage"], "story")

    def test_reopen_resets_later_stages_and_keeps_history(self):
        self.change("review", deliverable="Vision card")
        tracker.keep(self.root)
        self.decide("Structure", "Three beats", "Clear change")
        self.change("review", deliverable="Beat outline")
        tracker.keep(self.root)
        data = tracker.reopen(self.root, "story", "The ending changed")
        self.assertEqual(data["current_stage"], "story")
        self.assertEqual(data["stages"]["story"]["status"], "interview")
        self.assertEqual(data["stages"]["look"]["status"], "pending")
        self.assertEqual(data["stages"]["story"]["decisions"][0]["choice"], "Three beats")

    def test_open_question_add_and_resolve(self):
        tracker.update_open_question(self.root, add="Which tool will render this?")
        tracker.update_open_question(self.root, add="Is lip sync needed?")
        data = tracker.update_open_question(self.root, resolve=1)
        self.assertEqual(data["open_questions"], ["Is lip sync needed?"])
        with self.assertRaises(tracker.TrackerError):
            tracker.update_open_question(self.root, resolve=5)

    def test_full_path_completes_project(self):
        for name in tracker.STAGES:
            self.change("review", deliverable=f"{name} result")
            tracker.keep(self.root)
        data = self.load()
        self.assertIsNone(data["current_stage"])
        self.assertTrue(all(stage["status"] == "done" for stage in data["stages"].values()))
        self.assertIn("complete", data["next_action"].lower())

    def test_cli_status_and_error_exit_code(self):
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            code = tracker.main(["status", "--root", str(self.root)])
        self.assertEqual(code, 0)
        self.assertIn("Current stage: 1/8 brief [interview]", out.getvalue())

        err = io.StringIO()
        with contextlib.redirect_stderr(err):
            code = tracker.main(["keep", "--root", str(self.root)])
        self.assertEqual(code, 2)
        self.assertIn("not review", err.getvalue())

    def test_cli_json_status_is_machine_readable(self):
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            code = tracker.main(["status", "--root", str(self.root), "--json"])
        self.assertEqual(code, 0)
        data = json.loads(out.getvalue())
        self.assertEqual(data["current_stage"], "brief")


if __name__ == "__main__":
    unittest.main()