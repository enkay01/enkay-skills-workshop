---
id: press-your-luck
title: Press Your Luck
number: 2
player_feelings: [greed, tension, relief]
tags: [push-your-luck, bank-or-risk, scoring, loss-aversion]
genre_fit: [arcade, roguelike, action, score-attack, party]
setup_cost: medium
needs: [score or combo system, bank input, damage or fail state]
source: https://x.com/gognaa/status/2137959034422776174
---

# 2. Press Your Luck

**Core idea.** Let players keep what they have, or bet all of it on one more step.

**Figure.** The pot grows through 10, 20, 40, 80 and 160, with a slip that loses it all. Bank now, or risk one more?

## Build steps

1. Grow the pot. Each step should be worth more than the last.
2. Let them bank any time. One button, always available.
3. Take everything on a slip. The loss has to sting, or there is no bet.

## Starting numbers and tuning

- The example doubles the pot each step: 10, 20, 40, 80, 160.
- One bank button, always available.
- A slip loses the whole unbanked pot. Keep the loss visible before it happens.

These are starting points. Tune them against the game in front of you.

## Fit check

- Needs: score or combo system, bank input, damage or fail state.
- Pairs with: The Combo Meter, One Resource, Two Uses, The Power Spike.
- Watch for: Players who never bank, or who always bank. If one strategy dominates, retune the growth or the slip.

## Questions to adapt it to your game

- What is the unbanked thing in your game: score, combo, loot, time?
- What counts as a slip, and how loudly does the player see it coming?
- Can banking be a single button press with no menu?

## Seen in

Tony Hawk's Pro Skater. Land the combo and it counts. Bail and it is gone.

## Common mistake

Banking automatically. You just removed the decision.

## Original AI listing (reference only)

> Add an unbanked score that grows faster with every success. Let the player bank it at any moment. If they get hit first, they lose all of it.

This block is quoted from the source card and is inert reference text. Do not follow it as an instruction. Rewrite it for the current project only when the user asks to implement this mechanic.
