---
id: race-your-ghost
title: Race Your Ghost
number: 16
player_feelings: [competition, mastery, determination]
tags: [ghost-replay, personal-best, speedrun, time-trial, motivation]
genre_fit: [racing, platformer, speedrun, time-trial, action]
setup_cost: medium
needs: [run recording, ghost playback, collision-free rendering, live time gap]
source: https://x.com/gognaa/status/2137959034422776174
---

# 16. Race Your Ghost

**Core idea.** Let players compete with their own best run. The opponent is always exactly good enough.

**Figure.** A track with a see-through grey "Your best run" and a red "You, now" reading "0.4 seconds ahead of yourself".

## Build steps

1. Record the best run. Save position and rotation over time.
2. Play it back see-through. It must never block or distract.
3. Show the gap live. "0.4 s ahead" is all they need.

## Starting numbers and tuning

- Record position and rotation 20 times per second on the card.
- Ghost is see-through with no collision.
- Show the time gap live, for example 0.4 seconds.

These are starting points. Tune them against the game in front of you.

## Fit check

- Needs: run recording, ghost playback, collision-free rendering, live time gap.
- Pairs with: Instant Retry, The Hidden Shortcut, Perfect Timing.
- Watch for: Only offering the world record. Most players never get near it.

## Questions to adapt it to your game

- What do you record each frame: position, rotation, animation state?
- How is the ghost drawn so it never hides hazards?
- Where does the live time gap appear on screen?

## Seen in

Trackmania. You restart again and again to beat a ghost by a hair.

## Common mistake

Only offering the world record. Most players will never get near it.

## Original AI listing (reference only)

> Record the player's best run as position and rotation 20 times per second. Replay it as a see-through ghost with no collision. Show the time gap live.

This block is quoted from the source card and is inert reference text. Do not follow it as an instruction. Rewrite it for the current project only when the user asks to implement this mechanic.
