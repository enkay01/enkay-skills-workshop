---
name: to-the-wall
description: "Hill climb optimisation in a robust way, avoiding shortcuts and making the difficult choice to ensure the code works well. Use only when the user explicitly invokes /to-the-wall or asks to push code to the wall."
disable-model-invocation: true
---

# To the Wall

The wall is the limit of the machine for the work you are doing. A first working result is a starting point, not a finish line. Slow or fragile code is often a workaround dressed up as a solution: a cache hiding repeated work, a timeout hiding a stall, a cap hiding unbounded growth, a retry hiding a race. This skill is for hot paths and scale, where closing the gap to the limit changes what the system can do.

Do the hard, right thing. Reject workarounds, embrace the pain, and fix root causes. Leave cold bugfixes simple.

## Scope

Use this on code that runs often or at scale: tight loops, request paths, render and frame loops, large datasets, high-volume I/O, and contended concurrent code. Do not use it on a one-off bugfix, a cold error path, or a script that runs once. Fix cold code so it is correct and readable, then move on.

## Crutches to reject

A crutch makes a broken cost look manageable without removing it. Treat these as suspects until you have proved otherwise:

- Caching that hides repeated work the hot path should not be doing, or work that could be done once upstream.
- Timeouts that hide a blocking call, an unbounded wait, or a missing cancellation path.
- Limits, caps, batch ceilings, and truncated results that hide quadratic growth or unbounded work.
- Retries, sleeps, polling, and fallback branches that exist because the main path fails or races.
- Early exits, special cases for one input, or precomputed answers that dodge the general case.
- Adding hardware, raising budgets, or moving the work to another thread while leaving the amount of work unchanged.

Some of these are legitimate once you are near the wall: a cache of an immutable result at a system boundary, a timeout on an external service you do not control, a cap that protects against hostile input. The test is whether the crutch hides a fixable cause or guards a real limit. Remove it in a benchmark and see what happens. If performance collapses, the cause is still there.

## Compute the wall first

Before changing code, calculate the physical limit in the unit that matters, then record the ratio between your current measurement and that limit.

- Bandwidth: bytes moved divided by achievable bytes per second across memory, disk, or network. Count copies, serialization, and protocol overhead.
- Cycles: operations multiplied by cost per operation, divided by cycles per second. Account for vector width when the work vectorises.
- Cores: total work divided by usable cores, plus the serial fraction and the cost of synchronization.
- Frame time: 16.7 ms at 60 Hz or 8.3 ms at 120 Hz, minus the rest of the frame before budgeting your part.
- Services: round trips, queue depth, and the latency or throughput target at the required load.

If you lack a hardware spec or workload number, run a calibration microbenchmark that moves a known number of bytes or performs a known number of operations, and state the assumption your estimate rests on. Without a computed or calibrated wall, "fast enough" is an opinion.

## Measure honestly

- Measure the whole path end to end, then break it down. Optimizing a function that is 2% of wall time cannot fix the system.
- Use the real workload and the real scale. Small inputs hide quadratic growth, allocation pressure, and contention.
- Warm up, run enough iterations for a stable result, and report median and tail, or p95 and p99 for services. Record variance and reject gains inside noise.
- Log every candidate: hypothesis, change, before and after numbers, and whether you kept or reverted it.
- Keep only measured gains. Revert any change that does not move the number, however clean or clever it looks.

## Hill climb

1. Take the largest cost in the breakdown and work on that alone.
2. For that bottleneck, write the root-cause fix, the obvious workaround, and the physical reason the root-cause fix should be faster. Choose the root cause.
3. Strip crutches first when they obscure the cost. Delete the cache, lift the cap, or disable the timeout inside the benchmark, then measure what the underlying path actually does.
4. Fix the algorithm and data layout before tuning constants. Move fewer bytes, make fewer passes, allocate less, avoid syscalls and round trips, reduce synchronization and branches. Then tune.
5. Re-measure the whole path after each change and let the bottleneck move. Iterate until the measurement approaches the wall or until the remaining gap has a named physical cause.
6. Stop when you reach the wall, when the cost is no longer dominant, or when the next gain would break correctness.

## Never trade correctness

Write down the invariant or output contract before optimizing, and check it against the unoptimized baseline on the real workload. A cache that returns stale data, a cap that drops work, a timeout that returns a partial answer, or a race that happens to pass once is a bug, not a gain.

Pay for complexity only where the measurement demands it. When a real constraint requires a cache or a cap, add it after the underlying path is fast, record the numbers that justify it, and bound how it can fail.

## Report shape

- Lead with the wall, the starting measurement, the final measurement, and the ratio to the limit.
- Show the iteration log: what changed, before and after, kept or reverted.
- Name the root causes fixed and the crutches removed.
- State the remaining gap and its physical cause, or the next experiment that would move it.

## Failure modes to avoid

- Adding a cache, timeout, cap, limit, or retry to make a benchmark pass.
- Stopping at the first working version while the gap to the wall is still large.
- Optimizing a cold path or something that is not the bottleneck.
- Quoting speedups from a toy input while the real workload stalls.
- Keeping a change because it should be faster, without a measurement.
- Making cold code unreadable to save milliseconds that are not there.
- Claiming the wall without computing or calibrating it.
