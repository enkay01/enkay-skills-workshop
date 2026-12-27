---
name: move-37
description: "Think from first principles and find the Move 37 for a domain: the non-obvious move that changes the shape of the problem, pursued at 1000x the usual ambition. Use only when the user explicitly invokes /move-37 or asks for a Move 37."
disable-model-invocation: true
---

# Move 37

In the second game between AlphaGo and Lee Sedol, move 37 was a shoulder hit on the fifth line. Human players expected it to be a mistake. It came from evaluating the game from its rules instead of from how people had always played it. A Move 37 is the legal move that looks wrong under the inherited assumptions and wins because it changes the shape of the problem.

Apply that thinking to a domain. The user invokes `/move-37` and names the domain, or the domain is inferred from the current task. If neither supplies one, ask which domain the user wants, or state the domain you inferred and proceed.

## The domain

Name the domain in one sentence: what game is being played, who it is for, what counts as winning, and what the current accepted way to play is. If the current task is already open, read its context before defining the domain. A domain stated too broadly ("software", "design") produces a slogan, not a move. Narrow it to the specific game with a specific score.

## Think from first principles

Strip the domain down to what is actually true:

1. List the rules. What is fixed by physics, law, budget, time, platform or the real needs of the people involved? These are constraints.
2. List what is inherited. Practices, default architectures, standard prices, conventions and advice that people repeat because everyone does it. These are not constraints until proven otherwise.
3. Rebuild the model from the rules alone. Ask what the problem actually requires, what the user actually needs, and what a solution built from zero would do if nobody had solved it before.
4. Find the assumption that carries the most weight and has the least evidence. That assumption is the target.

## Set the ambition at 1000x

State the ordinary goal, then state the 1000x version. 1000x means the outcome is a thousand times larger in the unit the user cares about: users, speed, cost, lifespan, reach or certainty. It does not mean a longer list of ordinary steps.

Ask what would have to be true for the 1000x outcome to happen. Then ask what existing move becomes possible only at that scale, and what current thing would have to stop being done altogether. If the 1000x goal collapses into "work harder" or "spend more", the ambition is not yet a move. Keep going until scale changes the kind of solution required.

## Find the move

Generate three things before choosing:

- **The human move.** The expected, respectable approach. Say what it achieves and where its ceiling is.
- **The Move 37.** The legal move that ignores a load-bearing assumption. It should look wrong or strange to an expert who still holds that assumption. Explain the mechanism: why it works, what it makes cheap, what it makes irrelevant, and what it unlocks next. Check that it is legal under the real constraints.
- **The 1000x version of the Move 37.** The same idea pushed to the scale set above. Name what has to be built, automated or given up for the move to operate at that scale.

A candidate qualifies only when all of these hold:

- **Legal.** It works inside the real rules and constraints.
- **Non-obvious.** An expert following the usual play would not pick it, and you can say why.
- **Mechanistic.** You can explain the cause of its effect, not only the promise.
- **Sized.** You can say which part of the goal it reaches and by how much, in the unit that matters.
- **Testable.** You can name the observable result and the check that would reveal it. If not, convert it into an experiment that decides.

Discard candidates that are contrarian for their own sake, that assume a constraint away, or whose ambition is a word with nothing behind it.

## Procedure

1. Define the domain and what winning means.
2. Separate rules from inherited assumptions.
3. State the ordinary goal and the 1000x goal.
4. Write the human move.
5. Write the Move 37 and its mechanism.
6. Test it against all five checks. If it fails one, fix the cause or discard it and search again.
7. Write the 1000x version and what has to change to reach it.
8. Give the first concrete step and the measurement after it.
9. If the user asked for the work rather than the idea, do the work. Treat the plan as one pass and iterate, measure and stop at the stated stopping condition.

## Report shape

- Lead with the Move 37 in one sentence.
- Give the domain, the first-principles model and the assumption it breaks.
- Show the mechanism and the evidence or measurement that sizes it.
- Give the 1000x version and the first step toward it.
- Say what would falsify the move and what stays open.

## Failure modes to avoid

- A restatement of the obvious approach with a dramatic label.
- A 1000x goal that is only the ordinary goal with bigger numbers.
- Breaking a real constraint instead of an assumption.
- A slogan that commits to nothing and cannot be tested.
- Ignoring the current code, data, market or context that is already known.
- Treating every domain as a startup pitch.
