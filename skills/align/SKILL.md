---
name: align
description: "Align with the user on expectations for a spec, plan or design. Use on explicit invocation (/align) or when the user asks to align with you, align on expectations, or check that you are aligned. Restates what the user wants, where the spec or design delivers it, what was assumed, and what was asked for but is not there."
---

# Align

Do this when invoked:

> align with me on expectations. Tell me what you think I want and where the spec design will deliver it. Flag anything you assumed and anything I asked for which isn't there. Use the theory-of-mind skill if available - I'm an end user and prompter. I don't know every bit of reasoning you did.

## Theory of mind

If a theory-of-mind skill is available in this session, load it and follow it for this reply.

If it is not available, follow these principles:

- The reader sees only this reply and any files you name. They do not see your reasoning, your drafts, your tool output, or earlier steps you might mean by words like "above" or "as discussed."
- Restate the goal and any term you rely on in plain words before you use it to judge the spec or design.
- Name the file, heading or step so the reader can check your claim without hunting for it.
- Read the reply again as the reader. Cut anything that makes sense only to someone who watched you work.

## What to report

Keep it short enough to read in one pass. Use the same words the user used where they work.

1. **What I think you want.** State the outcome in plain words. Cover who it is for, what it should contain or do, and what done looks like, where the user stated them. Separate what the user asked for from what you inferred, if the difference matters.
2. **Where the spec or design delivers it.** For each item in 1, name where the spec, design or plan delivers it, by file and heading, step or decision. If no spec or design exists yet, say so and map against the intended plan instead of inventing a mapping. If an item is not delivered anywhere, say "not there yet" in this list.
3. **What I assumed.** List each point the user did not state that you relied on. Give the reason you assumed it in one clause, and what would change if it is wrong. If there are none, say so plainly.
4. **What you asked for that isn't there.** List gaps, conflicts and deferred items from the user's request. Say where a deferral is recorded, if it is. If there are none, say so plainly. Do not invent gaps to fill the section.
5. **What to confirm or correct.** Ask only the questions whose answers would change the work. End with those questions.

Do not claim you are aligned until the user confirms the flagged items. If this skill is invoked before building, wait for the reply before building on an assumption or a missing item. If it is invoked after delivery, this report alone changes nothing that was delivered.
