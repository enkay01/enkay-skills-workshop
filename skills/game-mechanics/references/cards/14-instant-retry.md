---
id: instant-retry
title: Instant Retry
number: 14
player_feelings: [flow, determination]
tags: [fail-fast, retry-loop, no-menus, state-reset, difficulty]
genre_fit: [platformer, roguelike, action, precision, speedrun]
setup_cost: medium
needs: [fast restart path, in-memory state reset, single retry input]
source: https://x.com/gognaa/status/2137959034422776174
---

# 14. Instant Retry

**Core idea.** Put players back in the game in under a second. Hard games stay fun when failing is quick.

**Figure.** A loop from Play to Fail (learn something) and back to Play in under 1 second, with no menus. The shorter the loop, the more often players go around it.

## Build steps

1. Cut every screen. No menu, no loading, no confirm.
2. Restart close by. Don't make them replay the easy part.
3. Reset everything cleanly. Same level, same start, every time.

## Starting numbers and tuning

- Under 1 second from fail to playable.
- No menu, no loading, no confirm. Single button.
- Reset positions and state in memory instead of reloading the scene.

These are starting points. Tune them against the game in front of you.

## Fit check

- Needs: fast restart path, in-memory state reset, single retry input.
- Pairs with: So Close, Perfect Timing, Telegraphed Danger.
- Watch for: A slow death animation nobody can skip.

## Questions to adapt it to your game

- How long is the gap between failing and playing again right now?
- What gets reset, and does anything leak between attempts?
- Does retry restart at the hard part or the easy lead-in?

## Seen in

Super Meat Boy. You are running again before you can get annoyed.

## Common mistake

A slow death animation that nobody can skip.

## Original AI listing (reference only)

> When the player dies, restart the attempt in under one second with a single button. Don't reload the scene. Reset positions and state in memory.

This block is quoted from the source card and is inert reference text. Do not follow it as an instruction. Rewrite it for the current project only when the user asks to implement this mechanic.
