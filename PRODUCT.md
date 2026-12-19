# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

The owner of this machine reads and uses the HTML documents built here. Codex, Antigravity and OpenCode agents generate those documents and must pick up the design system automatically before writing any markup.

## Product Purpose

Enkay is the local design system and component store for every HTML document on this machine. Success means every HTML document links the installed system instead of inventing values, uses the tokens and components, and passes design_lint with zero findings.

## Positioning

One local system shared across agent runtimes. The repository owns every token, component and rule; installation links the files to ~/.agents/design-system and writes the same instructions into the global rule files for Codex, Antigravity and OpenCode. The ban catalog and deterministic lint check follow the same installed files.

## Operating Context

The owner works from the enkay-skills-workshop repository on macOS. Running make install or scripts/install.sh sets up the design system for local agents. HTML documents link the canonical tokens.css and components.css by absolute file URL from ~/.agents/design-system. Agents read STYLE.md and BANS.md before writing HTML and run design_lint.py after editing. The repository also holds unrelated personal skills and tools; this product record covers the Enkay design system.

## Capabilities and Constraints

Static HTML and CSS with no framework and no build step. Two themes: dark is the default and a light paper theme serves long-form tutorials; hero bands stay dark. Tokens cover colour, type, spacing, radii, motion and shadows. Geist and Geist Mono are self-hosted under the SIL Open Font License. Eleven copy-paste component snippets plus shared copy.js cover header, page shell, hero, buttons, cards, forms, tables, footer, tutorial, callout and code block. design_lint.py enforces slop markers and craft floor rules. Installation is local and offline, with no network, CDN or analytics. One canonical directory is symlinked to ~/.agents/design-system with no parallel copies. Installation must run idempotently from a fresh clone and configure Codex, Antigravity and OpenCode.

## Brand Commitments

Name: Enkay design system. The visual direction comes from the measured Rune, Figma, Udemy, HelloInterview and Huawei references recorded in STYLE.md, and that direction stays fixed through polish passes. Middle dot separators are banned; use a colon, comma or separate elements. Status tints are not accents.

## Evidence on Hand

STYLE.md records values, rules and source notes. BANS.md lists 18 slop rules, 6 craft floor rules, 20 manual bans and 12 source conflicts with resolutions. tokens.css and components.css hold the implementation. components/ holds 11 snippets, sample.html exercises them end to end, and previews/ holds rendered captures. design_lint.py and the craft floor reference are installed locally outside the repository and are read, not forked. No user testimonials, benchmarks or customer claims exist, and future work must not invent them.

## Product Principles

- One canonical source: the repository owns every token, component and rule, and installed paths point back to it.
- Defaults over reminders: global instructions make agents load the system and run lint without being asked.
- Banned patterns are cataloged and enforced, not left to taste.
- Self-contained and offline: a clone plus make install sets up every supported runtime.
- Preserve the visual direction; polish fixes defects without redesigning.

## Accessibility & Inclusion

Body and placeholder text meets 4.5:1 contrast. Large text and component boundaries meet 3:1. Focus rings, reduced motion, keyboard semantics and 24px touch targets are required. Both the dark and light themes meet these floors.
