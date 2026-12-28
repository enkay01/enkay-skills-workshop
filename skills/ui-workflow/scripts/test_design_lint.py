import json
import os
import tempfile
import unittest

import design_lint


class InlineSuppressionTests(unittest.TestCase):
    def scan(self, html):
        fd, path = tempfile.mkstemp(suffix=".html")
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as f:
                f.write(html)
            return design_lint.scan_file(path, {})
        finally:
            os.unlink(path)

    def rules(self, findings):
        return [f.rule for f in findings]

    def test_disable_line_suppresses_same_line(self):
        html = (
            '<h1 class="bg-clip-text text-transparent">Hi</h1>\n'
            '<p>Other</p>\n'
        )
        self.assertIn("S001", self.rules(self.scan(html)))

        suppressed = (
            '<h1 class="bg-clip-text text-transparent">Hi</h1><!-- design-floor-disable-line S001 -->\n'
            '<p>Other</p>\n'
        )
        self.assertNotIn("S001", self.rules(self.scan(suppressed)))

    def test_ui_workflow_disable_line_suppresses_same_line(self):
        suppressed = (
            '<h1 class="bg-clip-text text-transparent">Hi</h1><!-- ui-workflow-disable-line S001 reason -->\n'
            '<p>Other</p>\n'
        )
        self.assertNotIn("S001", self.rules(self.scan(suppressed)))

    def test_disable_next_line_suppresses_following_line(self):
        html = (
            '<!-- design-floor-disable-next-line S001 -->\n'
            '<h1 class="bg-clip-text text-transparent">Hi</h1>\n'
            '<p>Other</p>\n'
        )
        self.assertNotIn("S001", self.rules(self.scan(html)))

    def test_ui_workflow_disable_next_line_suppresses_following_line(self):
        html = (
            '<!-- ui-workflow-disable-next-line S001 reason -->\n'
            '<h1 class="bg-clip-text text-transparent">Hi</h1>\n'
            '<p>Other</p>\n'
        )
        self.assertNotIn("S001", self.rules(self.scan(html)))

    def test_disable_next_line_does_not_suppress_comment_line_only(self):
        html = (
            '<h1 class="bg-clip-text text-transparent">Hi</h1>\n'
            '<!-- design-floor-disable-next-line S001 -->\n'
            '<p>Other</p>\n'
        )
        self.assertIn("S001", self.rules(self.scan(html)))

    def test_file_wide_disable_still_works(self):
        html = (
            '<!-- design-floor-disable S001 -->\n'
            '<h1 class="bg-clip-text text-transparent">Hi</h1>\n'
        )
        self.assertNotIn("S001", self.rules(self.scan(html)))

    def test_ui_workflow_file_wide_disable_works(self):
        html = (
            '<!-- ui-workflow-disable S001 reason -->\n'
            '<h1 class="bg-clip-text text-transparent">Hi</h1>\n'
        )
        self.assertNotIn("S001", self.rules(self.scan(html)))

    def test_no_suppression_reports_finding(self):
        html = '<h1 class="bg-clip-text text-transparent">Hi</h1>\n'
        findings = self.scan(html)
        self.assertEqual(self.rules(findings), ["S001"])
        self.assertEqual(findings[0].line, 1)


class ConfigFallbackTests(unittest.TestCase):
    def test_loads_ui_workflow_before_legacy_design_floor_config(self):
        cwd = os.getcwd()
        with tempfile.TemporaryDirectory() as tmp:
            try:
                os.chdir(tmp)
                with open("design-floor.json", "w", encoding="utf-8") as f:
                    json.dump({"ignoreRules": ["S002"]}, f)
                self.assertEqual(design_lint.load_config(None), {"ignoreRules": ["S002"]})

                with open("ui-workflow.json", "w", encoding="utf-8") as f:
                    json.dump({"ignoreRules": ["S001"]}, f)
                self.assertEqual(design_lint.load_config(None), {"ignoreRules": ["S001"]})
            finally:
                os.chdir(cwd)


if __name__ == "__main__":
    unittest.main()
