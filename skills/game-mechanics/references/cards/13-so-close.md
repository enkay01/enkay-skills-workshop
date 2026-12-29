---
id: so-close
title: So Close
number: 13
player_feelings: [hope, determination]
tags: [near-miss, progress-bar, retry, motivation, loss-screen]
genre_fit: [action, platformer, roguelike, boss-rush, puzzle]
setup_cost: low
needs: [progress metric, loss screen, best-attempt record]
source: https://x.com/gognaa/status/2137959034422776174
---

# 13. So Close

**Core idea.** Show players how near they were when they lost. "Almost" is why they press retry.

**Figure.** A progress bar at 94% with a marker for "You died here" and the goal marked "Boss defeated". A loss at 94% feels like a promise.

## Build steps

1. Track the progress. Distance, boss health or time.
2. Show it when they lose. One bar, one marker, no clutter.
3. Mark their best. Give them a line to beat.

## Starting numbers and tuning

- Figure: loss at 94%, marker at the death point, goal marked at the end.
- One bar, one marker, no clutter.
- Retry button directly under the bar.

These are starting points. Tune them against the game in front of you.

## Fit check

- Needs: progress metric, loss screen, best-attempt record.
- Pairs with: Instant Retry, The Hidden Shortcut, Risk and Reward.
- Watch for: Faking the near miss. Players notice and stop trusting the bar.

## Questions to adapt it to your game

- What progress can you measure honestly: distance, boss health, time?
- Where does the death marker sit against the goal and their best attempt?
- Is the retry button directly under the bar?

## Seen in

Cuphead. When a boss beats you, you see how far you got.

## Common mistake

Faking the near miss. Players notice, and they stop trusting you.

## Original AI listing (reference only)

> On the lose screen, show one progress bar with where the player died, their best attempt and the goal. Put the retry button directly under it.

This block is quoted from the source card and is inert reference text. Do not follow it as an instruction. Rewrite it for the current project only when the user asks to implement this mechanic.
