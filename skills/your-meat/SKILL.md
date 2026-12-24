---
name: your-meat
description: Cut advertising-tagline comma parallelism from web UI text. Detects phrases like "Real jobs, real results", "One pizza, two ways", and "Your house, built simply" and rewrites them as concrete claims. Use when writing or reviewing headlines, hero text, taglines, landing pages, feature cards, empty states, onboarding screens, or any UI microcopy.
---

# Your Meat

Web UI copy drifts into the advertising tagline. Two short phrases, a comma, no verb, and a rhythm that sounds like a claim while carrying none. This skill names the pattern, shows how to spot it, and rewrites it as information. It is the UI copy counterpart to unslop, which cuts AI tells from prose.

## The pattern

The tagline couplet. Two balanced fragments, two to five words each, joined by a comma that does the work of "and" or "which is."

- "Real jobs, real results." Two noun phrases with "real" repeated across the comma. The repetition is anaphora, and "real" is an intensifier that cannot be checked.
- "One pizza, two ways." Numerical parallelism. A cardinal number plus a noun on each side.
- "Your house, built simply." A noun phrase plus a reduced relative clause. The full sentence would be "Your house, which is built simply."

The rhetorical names are asyndeton, the omission of conjunctions, over isocolon, two phrases matched in structure and length. The grammatical fact that matters is that neither half contains a finite verb. Nothing is stated, so nothing can be checked. The two-beat cadence is the entire product.

Why it fails in UI. The phrase is interchangeable. "Real jobs, real results" could sit unchanged on any job board and "Your house, built simply" on any builder's site. A headline that survives a swap between competitors is decoration. Rhythm is doing the work facts should do.

## Detect it

A phrase is the tagline couplet when any of these hold:

1. A comma joins two fragments and neither side has a finite verb.
2. A word repeats across the comma: "real X, real Y", "fast X, fast Y", "more X, more Y".
3. Numbers parallel across the comma: "one X, two ways", "three steps, zero hassle".
4. The second fragment is a participle or adverb tail: "built simply", "encrypted", "done right", "made easy".
5. The swap test fails. The phrase would fit an unrelated competitor's product unchanged.
6. The phrase lands as a two-beat punch, roughly two to five words per side.

The missing verb is the reliable tell. A comma plus a conjunction joining two complete clauses is ordinary grammar, not the couplet. Single nouns and short verb phrases are fine too. "Settings", "Track order", and "Save draft" are not the pattern.

## Rewrite it

Replace the rhythm with a claim. Name the actor, the action, and one checkable detail: a number, a deadline, a mechanism, or a guarantee.

| Before | After |
| --- | --- |
| Real jobs, real results | We place candidates in paid roles within 30 days. |
| One pizza, two ways | Choose thin or deep-dish crust at checkout. |
| Your house, built simply | We build fixed-price homes in 12 weeks. |
| Your data, encrypted | Files are encrypted with AES-256 before they leave your device. |
| Fast setup, real results | Your first report is ready five minutes after you connect a source. |

Rules for the rewrite:

- One clause with a subject and a verb beats two fragments.
- A specific number or deadline beats an intensifier. Cut "real", "truly", "simply", and "effortlessly".
- When the layout forces extreme brevity, use one noun or one verb phrase. Never a couplet.
- If no true claim exists behind the slogan, say so. A page whose headline cannot be made specific has an honesty problem, and the fix is content, not copy.

## Scope

Applies to user-facing web text: headings, subheadings, taglines, feature card titles and bodies, section headers, buttons, labels, tooltips, empty states, onboarding screens, pricing pages, and marketing landing copy. When writing UI text, check every heading against the detection list before you ship it. When reviewing, mark each hit and rewrite it in place.

Render a client's existing tagline as given. The skill governs copy the product writes for itself, not text quoted from a brand.

This is not a ban on commas, short copy, or parallelism inside real clauses. Short copy is fine when it carries a fact. The target is the verbless comma couplet that makes a page sound like an advertisement instead of being one.
