#!/usr/bin/env python3
"""ui-workflow lint: deterministic checks for AI-slop UI markers and craft-floor violations.

Migrated from design-floor so Enkay design-system and ui-workflow share one deterministic floor.
Scans UI source files (html, css, scss, js, jsx, ts, tsx, vue, svelte, astro) for
two rule families:

  S-rules  slop markers. Each firing rule adds one to the "stack". Six or more
           distinct S-rules across a surface is a template verdict: the file set
           reads as generated defaults rather than made decisions.
  C-rules  craft floors: mechanical quality minimums (spacing scale, weight
           floor, shadow depth). They never count toward the stack.

Exit codes: 0 clean, 2 findings, 1 usage/internal error.
Output: human text by default, --format json for automation, --list-rules for the catalog.

Suppressions, narrowest first (design-floor-disable* aliases remain supported):
  inline:  ui-workflow-disable <rule>            (whole file)
           ui-workflow-disable-line <rule>       (that line)
           ui-workflow-disable-next-line <rule>  (next line)
  config:  ui-workflow.json (or legacy design-floor.json) in the project root (or --config path):
           { "ignoreRules": ["S003"], "ignoreValues": {"S002": ["Inter"]},
             "ignoreFiles": ["test/**", "src/fixtures/**"] }
Suppressions need a reason recorded beside them; the tool never adds one for you.
"""
import argparse
import fnmatch
import glob as globmod
import json
import os
import re
import sys

EXTS = (".html", ".css", ".scss", ".js", ".jsx", ".ts", ".tsx", ".vue", ".svelte", ".astro")

HEX_PURPLE = r"#(?:6[36789abcdef]|[78][0-9a-f])[0-9a-f]{4}\b"
PURPLE_WORDS = r"(?:purple|indigo|violet|fuchsia)"
EMOJI_CLASS = ("\U0001F300-\U0001FAFF\U00002600-\U000027BF"
               "\U0001F900-\U0001F9FF\u2705\u2728\u26A1")
EMOJI = re.compile("[" + EMOJI_CLASS + "]")
HEADING_EMOJI = re.compile(
    r"<(h[1-6]|button|label|a|span|p)\b[^>]*>[^<]*[" + EMOJI_CLASS + "]"
)
CSS_COLOR = re.compile(r"#[0-9a-fA-F]{3}\b|#[0-9a-fA-F]{6}\b")
SVG_COUNT = re.compile(r"<svg\b", re.IGNORECASE)
GRID_34 = re.compile(r"grid-cols-[34]\b|md:grid-cols-[34]\b|lg:grid-cols-[34]\b")

FIX_HINTS = {
    "S001": "Pick the surface's committed palette; a gradient on hero or headline text is an unmade default.",
    "S002": "Declare a chosen typeface with a reason the category could not guess; self-host it.",
    "S003": "Let the heading carry its own weight; delete the label above it.",
    "S004": "Icons are drawn, from one library, in one stroke and weight; emoji are not an icon system.",
    "S005": "Blur and translucency are specific effects with a job; give them one or remove them.",
    "S006": "Shadows come from a light source: real offset, soft blur. A zero-offset colored halo is decoration.",
    "S007": "Author one motion moment; entrance fades on every section read as assembly.",
    "S008": "Derive the page order from this product's story, not the category's stock sequence.",
    "S009": "Show real proof or none; label illustrative values as synthetic.",
    "S010": "Say what the product does in the product's own words.",
    "S011": "A badge above the headline is the template's signature; the offer stands without it.",
    "S012": "Group by proximity and content shape; equal icon-cards are the lazy container.",
    "S013": "Fake window chrome imitates a product shot; build the working thing instead.",
    "S014": "Near-black tints are a decision; declare the surface color once, with a reason.",
    "S015": "Numbers on sections only when the sequence itself carries information.",
    "S016": "One primary action, named for what it does; demote the rest.",
    "S017": "Numbers and headlines appear as set text; theatrics do not carry information.",
    "S018": "Author real content at full fidelity and label what is synthetic.",
    "C001": "Spacing values are multiples of 4 (2 for hairlines) from a declared scale.",
    "C002": "UI text weight stays at 400 or above; thin weights fail at small sizes.",
    "C003": "A zero-blur offset shadow is a costume; shadows need offset and blur together.",
    "C004": "Declare depth once per element: border or shadow, not both.",
    "C005": "Card radii stay in the 8-16px band; pills belong to small controls.",
    "C006": "Uppercase tracking is label chrome; it rarely carries meaning twice.",
}

RULES = [
    ("S001", "error", "purple/indigo gradient wash or gradient-clipped headline text"),
    ("S002", "review", "default typeface (Inter/Roboto/system) with no declared alternative"),
    ("S003", "error", "eyebrow/kicker/overline label above a heading"),
    ("S004", "error", "emoji standing in for an icon system in UI chrome"),
    ("S005", "review", "glass/backdrop-blur panel"),
    ("S006", "error", "zero-offset colored glow shadow"),
    ("S007", "error", "scroll fade-up entrance on many sections (5+ in one file)"),
    ("S008", "error", "stock section order hero/logos/features/testimonials/pricing/faq/cta"),
    ("S009", "error", "invented proof: fake stats, lorem ipsum, star rows"),
    ("S010", "error", "generic AI marketing copy phrase or 'Not X. Y.' slogan"),
    ("S011", "error", "pill badge above the hero headline"),
    ("S012", "review", "equal icon-card grid of 3-4 as page structure"),
    ("S013", "error", "fake browser window dots"),
    ("S014", "review", "tinted near-black (#0B0B0B/#111) surface"),
    ("S015", "error", "decorative 01/02/03 section numbering"),
    ("S016", "error", "the 'Get Started' + 'Learn More' hero button pair"),
    ("S017", "error", "count-up numbers or self-typing headline"),
    ("S018", "error", "placeholder media (pravatar, placehold, placekitten)"),
    ("C001", "error", "margin/padding/gap px value off the 4px scale"),
    ("C002", "error", "font weight below 400 for UI text"),
    ("C003", "error", "hard offset shadow with zero blur"),
    ("C004", "review", "border and shadow stacked on one element"),
    ("C005", "review", "card radius above 24px"),
    ("C006", "review", "uppercase + wide tracking label chrome"),
]


class Finding:
    def __init__(self, rule, path, line, message, hint):
        self.rule, self.path, self.line = rule, path, line
        self.message, self.hint = message, hint

    def as_dict(self):
        return {
            "rule": self.rule, "file": self.path, "line": self.line,
            "message": self.message, "fix": self.hint,
        }


def load_config(path):
    candidates = [path] if path else ["ui-workflow.json", "design-floor.json"]
    for candidate in candidates:
        if not os.path.isfile(candidate):
            continue
        try:
            with open(candidate, "r", encoding="utf-8") as f:
                return json.load(f)
        except (ValueError, OSError):
            return {}
    return {}


def is_ignored_path(path, patterns):
    norm = os.path.normpath(path).replace(os.sep, "/")
    for pat in patterns or []:
        if fnmatch.fnmatch(norm, pat.replace(os.sep, "/")) or fnmatch.fnmatch(os.path.basename(norm), pat):
            return True
    return False


def parse_inline_ignores(lines):
    """Map one-based line number -> set of ignored rules; and file-wide set."""
    file_ignored, line_ignored, next_line = set(), {}, {}
    for i, text in enumerate(lines):
        marker = re.search(
            r"(?:ui-workflow|design-floor)-disable(?:-line|-next-line)?\s+([A-Z]\d{3})",
            text,
        )
        if not marker:
            continue
        rid = marker.group(1)
        if "disable-next-line" in text:
            next_line[i + 2] = rid
        elif "disable-line" in text:
            line_ignored.setdefault(i + 1, set()).add(rid)
        else:
            file_ignored.add(rid)
    for target, rid in next_line.items():
        line_ignored.setdefault(target, set()).add(rid)
    return file_ignored, line_ignored


def scan_file(path, config):
    try:
        with open(path, "r", encoding="utf-8", errors="replace") as f:
            text = f.read()
    except OSError:
        return []
    lines = text.split("\n")
    file_ignored, line_ignored = parse_inline_ignores(lines)
    ignore_rules = set(config.get("ignoreRules", []))
    ignore_values = config.get("ignoreValues", {})
    findings = []
    rule_lines = {}

    def flag(rule, line_no, message):
        if rule in file_ignored or rule in ignore_rules:
            return
        if rule in line_ignored.get(line_no, set()):
            return
        for pat, values in (ignore_values or {}).items():
            if pat == rule and any(v.lower() in message.lower() for v in values):
                return
        findings.append(Finding(rule, path, line_no, message, FIX_HINTS.get(rule, "")))

    lower_text = text.lower()
    has_font_face = "@font-face" in lower_text
    declared_family = re.search(r"font-family\s*:\s*([^;\"\']+)", text)
    declared_family_names = (declared_family.group(1).lower() if declared_family else "")
    custom_family = has_font_face or (
        declared_family is not None
        and not re.match(r"^\s*(inter|roboto|arial|helvetica|system-ui|sans-serif)", declared_family_names)
    )

    for i, raw in enumerate(lines):
        ln = i + 1
        low = raw.lower()

        # S001 purple gradient / gradient text
        if re.search(r"linear-gradient\([^)]*(?:%s|%s)" % (PURPLE_WORDS, HEX_PURPLE), low) or \
           re.search(r"\b(?:from|via|to)-(?:purple|indigo|violet|fuchsia)(?:-\d+)?\b", low) or \
           "bg-clip-text" in low or "background-clip: text" in low:
            rule_lines.setdefault("S001", []).append(ln)

        # S002 default typeface
        if not custom_family and re.search(r"\b(inter|roboto|system-ui)\b", low):
            rule_lines.setdefault("S002", []).append(ln)

        # S003 eyebrow label classes
        if re.search(r"class=\"[^\"]*(?:eyebrow|kicker|overline|section-label|topline)[^\"]*\"", low):
            rule_lines.setdefault("S003", []).append(ln)

        # S004 emoji in chrome
        if HEADING_EMOJI.search(raw):
            rule_lines.setdefault("S004", []).append(ln)
        elif "<svg" not in low and EMOJI.search(raw) and re.search(r"<(?:h[1-6]|button|label|a)\b", low):
            rule_lines.setdefault("S004", []).append(ln)

        # S005 glass
        if re.search(r"backdrop-filter|backdrop-blur", low):
            rule_lines.setdefault("S005", []).append(ln)

        # S006 glow shadow (zero offsets, colored/large blur)
        for m in re.finditer(r"box-shadow\s*:\s*([^;\"']+)", low):
            val = m.group(1)
            if re.match(r"\s*0(?:px)?\s+0(?:px)?\s+\d+px", val) or re.match(r"\s*0\s+0\s+\d+px\s+rgba?\(", val):
                rule_lines.setdefault("S006", []).append(ln)
                break

        # S007 fade everywhere
        if re.search(r"(?:fade-?up|fade-?in|reveal|animate-on-scroll|data-aos|whileInView)", low):
            rule_lines.setdefault("S007_list", []).append(ln)

        # S009 fake proof
        if re.search(r"lorem ipsum|trusted by [\d,+.k]|%?\s*\d+\s*\+?\s*(?:happy\s+)?(?:users|projects|clients|teams|customers)|9[05-9]%\s*(?:satisfied|satisfaction)|★★★★★|☆☆☆☆☆", low):
            rule_lines.setdefault("S009", []).append(ln)

        # S010 slop copy
        if re.search(r"elevate your|unlock (?:your |the )?(?:potential|future)|supercharge|seamless(?:ly)?(?:,| and) scalable|take your .{0,40}to the next level|game-?changer", low) or \
           re.search(r"\bnot [a-z]{3,}\.\s*[A-Z]", raw):
            rule_lines.setdefault("S010", []).append(ln)

        # S013 window dots
        if re.search(r"class=\"[^\"]*(?:window-dots|traffic-light|fake-browser|browser-bar)[^\"]*\"", low) or \
           ("bg-red-500" in low and "bg-yellow" in low and "bg-green" in low):
            rule_lines.setdefault("S013", []).append(ln)

        # S014 tinted near-black
        if re.search(r"#0[bB]0[bB]0[bB]\b|#0[aA]0[aA]0[aA]\b|#111(?:111)?\b", raw):
            rule_lines.setdefault("S014", []).append(ln)

        # S015 section numbering
        if re.search(r">\s*0[1-9]\s*<", raw) or re.search(r"class=\"[^\"]*section-number[^\"]*\"", low):
            rule_lines.setdefault("S015", []).append(ln)

        # S016 hero pair
        if re.search(r"get\s+started", low):
            rule_lines.setdefault("S016_get", []).append(ln)
        if re.search(r"learn more", low):
            rule_lines.setdefault("S016_learn", []).append(ln)

        # S017 countup / typing
        if re.search(r"count-?up|typewriter|typed\.js|react-countup|useTypewriter", low):
            rule_lines.setdefault("S017", []).append(ln)

        # S018 placeholder media
        if re.search(r"pravatar\.cc|placehold\.co|placekitten", low):
            rule_lines.setdefault("S018", []).append(ln)

        # S011 pill badge above h1 (two-line window)
        if i + 1 < len(lines):
            pair = raw + "\n" + lines[i + 1]
            if re.search(
                r"<(?:span|p|div)[^>]*class=\"[^\"]*(?:badge|pill)[^\"]*\"[^>]*>[^<]{0,80}</(?:span|p|div)>\s*<h[12]\b",
                pair,
            ):
                rule_lines.setdefault("S011", []).append(ln)

        # C001 spacing off scale (css px values and tailwind arbitrary values)
        for m in re.finditer(r"(?:margin|padding|gap|inset)[^:;{}]*:\s*[^;{}]*?(\d+)px", low):
            v = int(m.group(1))
            if v >= 4 and v % 4 != 0:
                rule_lines.setdefault("C001", []).append(ln)
                break
        if re.search(r"\b[mp][trblxy]?\[-\d+px\]|\bgap\[-\d+px\]", raw):
            m = re.search(r"\[\s*(\d+)px\s*\]", raw)
            if m and int(m.group(1)) >= 4 and int(m.group(1)) % 4 != 0:
                rule_lines.setdefault("C001", []).append(ln)

        # C002 weight floor
        if re.search(r"font-weight\s*:\s*[123]00", low) or re.search(r"\bfont-(?:thin|extralight|light)\b", low):
            rule_lines.setdefault("C002", []).append(ln)

        # C003 hard offset shadow
        if re.search(r"box-shadow\s*:\s*[^;\"']*?\d+px\s+\d+px\s+0(?:px)?(?:\s|[,;\"'])", low):
            rule_lines.setdefault("C003", []).append(ln)

        # C004 border + shadow double
        if re.search(r"border(-[trblxy])?(?:-(?:top|bottom|left|right))?\s*:\s*[1-9]", low) and \
           re.search(r"box-shadow", low):
            rule_lines.setdefault("C004", []).append(ln)

        # C005 radius oversize
        for m in re.finditer(r"border-radius\s*:\s*(\d+)px", low):
            if int(m.group(1)) > 24:
                rule_lines.setdefault("C005", []).append(ln)
                break
        if re.search(r"\brounded-(?:3xl|full)\b", low):
            rule_lines.setdefault("C005", []).append(ln)

        # C006 uppercase wide tracking
        if re.search(r"text-transform\s*:\s*uppercase", low) and re.search(r"letter-spacing\s*:\s*0\.[1-9]\d*em", low):
            rule_lines.setdefault("C006", []).append(ln)

    # file-level rules
    fades = rule_lines.pop("S007_list", [])
    if len(fades) >= 5:
        for ln in fades[:20]:
            rule_lines.setdefault("S007", []).append(ln)
    get = rule_lines.pop("S016_get", [])
    learn = rule_lines.pop("S016_learn", [])
    if get and learn:
        rule_lines.setdefault("S016", []).append(get[0])

    # S008 stock order (file-level keyword walk)
    canonical = ["hero", "logo", "feature", "testimonial", "pricing", "faq", "cta", "brand"]
    hits = []
    for kw in canonical:
        m = re.search(r"(?:id|class)\s*=\s*[\"'][^\"']*" + kw, lower_text)
        if m:
            hits.append((m.start(), kw))
    hits.sort()
    seq = [kw for _, kw in hits]
    if len(seq) >= 5 and seq == [k for k in canonical if k in seq]:
        rule_lines.setdefault("S008", []).append(1)

    # S012 icon-card grid
    if GRID_34.search(text) and len(SVG_COUNT.findall(text)) >= 3 and re.search(r"rounded-(?:xl|2xl|3xl)", lower_text):
        rule_lines.setdefault("S012", []).append(1)

    for rid in sorted(rule_lines):
        for ln in rule_lines[rid][:10]:
            flag(rid, ln, RULES_MSG[rid])
    return findings


RULES_MSG = {r[0]: r[2] for r in RULES}


def collect_files(paths):
    out = []
    for p in paths:
        if os.path.isdir(p):
            for root, dirs, files in os.walk(p):
                dirs[:] = [d for d in dirs if d not in ("node_modules", ".git", "dist", "build", ".next")]
                for name in files:
                    if name.lower().endswith(EXTS):
                        out.append(os.path.join(root, name))
        elif os.path.isfile(p):
            out.append(p)
        else:
            for g in globmod.glob(p, recursive=True):
                if os.path.isfile(g):
                    out.append(g)
    return out


def main():
    ap = argparse.ArgumentParser(description="ui-workflow deterministic UI lint")
    ap.add_argument("paths", nargs="*")
    ap.add_argument("--format", choices=["text", "json"], default="text")
    ap.add_argument("--config", default=None)
    ap.add_argument("--list-rules", action="store_true")
    args = ap.parse_args()

    if args.list_rules:
        for rid, sev, desc in RULES:
            print("%s  %-6s %s" % (rid, sev, desc))
        return 0
    if not args.paths:
        ap.error("paths required (files, directories, or globs)")

    config = load_config(args.config)
    files = collect_files(args.paths)
    ignore_files = config.get("ignoreFiles", [])
    files = [f for f in files if not is_ignored_path(f, ignore_files)]

    findings = []
    for f in files:
        findings.extend(scan_file(f, config))

    slop_rules_fired = sorted({f.rule for f in findings if f.rule.startswith("S")})
    template = len(slop_rules_fired) >= 6

    if args.format == "json":
        print(json.dumps({
            "files": len(files),
            "findings": [x.as_dict() for x in findings],
            "slopStack": slop_rules_fired,
            "stackCount": len(slop_rules_fired),
            "verdict": "template" if template else ("clean" if not findings else "findings"),
        }, indent=2))
    else:
        if not findings:
            print("clean: %d file(s), 0 findings, stack 0/%d" % (len(files), 6))
        else:
            for x in findings:
                print("%s:%d  %s  %s" % (x.path, x.line, x.rule, x.message))
                if x.hint:
                    print("    fix: %s" % x.hint)
            print(
                "\n%d finding(s) in %d file(s). slop stack: %d/6 (%s)"
                % (len(findings), len(files), len(slop_rules_fired),
                   "TEMPLATE-GENERATED" if template else ", ".join(slop_rules_fired) or "none")
            )
    return 0 if not findings else 2


if __name__ == "__main__":
    sys.exit(main())
