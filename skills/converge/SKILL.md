---
name: converge
description: "Systematically reduce architectural entropy across a codebase: map the system, find duplicate implementations and structural deviations, refactor in verified batches, delete what was replaced, and add checks that keep the mess from returning. Use when the user asks to standardize, normalize, decouple, simplify or restructure a whole codebase or a large part of it."
disable-model-invocation: true
---

# Converge

Converge reduces architectural entropy across a codebase. The goal is a structured engineering system. It should be easy to understand and maintain, and it should support large-scale parallel development by agents.

Assume today is the product's first day, but the current real requirements, business constraints and product form are already known. Decide what the codebase should look like if it were designed today with that knowledge. Then move toward that state in small, verified refactoring steps. Do not rewrite the system in one pass.

Use this skill for broad, long-running restructuring. For one module's interface or one local fix, use a smaller skill.

## Engineering properties

Measure the work against these properties.

### Single source of truth

Every business rule, data definition, configuration value, piece of state and design standard has one authoritative source. Everything else reads from it or points to it.

### Canonical implementation

Keep one standard implementation for each piece of semantics and each responsibility. Remove legacy parallel implementations, duplicated logic, temporary patches, compatibility layers with no callers, and multiple coexisting solutions to the same problem. Keep compatibility code that has real callers or an explicit contract.

### Deep modules

Following John Ousterhout's *A Philosophy of Software Design*, hide complexity inside a module and expose it through an interface that is as small and stable as possible. Remove shallow modules, forwarding layers that add nothing, and abstractions that leak their internals.

### High cohesion, low coupling

Each module has one clear responsibility, an owner, and a direction of dependencies. The parts inside a module belong together. The contract between modules is stable. Circular dependencies, implicit coupling, cross-layer access and shared mutable state are defects.

### Locality of change

One business concept lives in one logical place. A single requirement should not force synchronized edits across many unrelated files.

### Deletion over accumulation

Ask first whether the complexity can be deleted. When you add a new standard implementation, migrate every caller, then delete the old one once you have proved it is safe. Old and new systems must not coexist for long.

### Enforceable architecture

Turn each standard into a machine-checkable constraint: the type system, lint rules, AST checks, contract tests, CI. This stops later work from reintroducing what was removed.

## Isolation and records

Do the work in a fresh git worktree cut from the mainline commit, so the user's in-progress changes stay untouched. Commit each completed batch on its own.

Keep three records current as you go:

- Progress file: what was scanned, what changed, what was verified, and what comes next. Record a round as closed before starting the next one.
- Architecture decision records: one per structural decision. Each states the context, the options considered, the option chosen, and the reason.
- Optimization task pool: every discovered issue that is not yet done, ranked, with its evidence and the area it belongs to.

If the repository has no convention for these, use a `.converge/` directory at the root with `progress.md`, `adr/` and `tasks.md`.

## First pass: understand the system

Change nothing until you can explain:

- the real business and its domain vocabulary;
- the architecture and how the modules relate;
- past decisions and constraints that still apply, including comments, ADRs and git history;
- the technology stack and what each part is used for;
- the existing tests and what they really cover;
- production constraints: data compatibility, external contracts, deployment shape.

Then write the architecture map:

- a dependency graph of modules and layers;
- a state ownership map: who owns each piece of mutable state, who reads it, and who writes it;
- a list of duplicate implementations of the same semantics;
- a list of technical solutions that coexist for the same job;
- a list of deviations from the repository's own standards.

Plan from the full map. Refactoring from a partial map moves the mess around.

## The remediation loop

Repeat until the task pool is empty or the user stops the work:

1. Scan the whole system for entropy.
2. Analyze the real callers and dependencies of each candidate. Read the code. Do not infer from names.
3. Write several options for the change.
4. Choose the option with the lowest total complexity, counting the complexity left to callers.
5. Establish a behavioral baseline: run the tests, record the results, and add tests where coverage is missing.
6. Migrate all callers in one batch.
7. Delete the implementation that was replaced.
8. Get an independent review. If subagents are available, give the diff to one that did not write it. Otherwise reread the full diff as if someone else wrote it.
9. Run verification.
10. Add an anti-regression constraint.
11. Record the result and begin the next round.

Each round is a closed loop. Do not stop after creating a new abstraction, directory or interface. A round ends when the old path is gone and the new path is the only one left.

## Areas to inspect

Cover every area, not only the ones you find interesting:

- UI components and the design system
- Business logic and the domain model
- API interfaces and data contracts
- State management and data flow
- Data access and caching
- Configuration and environment variables
- Error handling and retry behavior
- Logging and observability
- Permissions and authentication
- Naming, directory structure and module boundaries
- Utility functions and shared infrastructure
- Tests, build and the development toolchain

For each area, note what exists, what is canonical, what duplicates it, and what deviates. Turn the findings into concrete tasks.

## The deletion test

Apply this test to every layer of abstraction. If this layer were deleted, would the complexity disappear, or would it spread to the callers?

- If it disappears, the layer adds nothing. Delete it.
- If it spreads, the layer does real work. Keep it and make its interface smaller.

## Guardrails

- Do not abstract for its own sake.
- Do not move directories unless the new layout removes a real ambiguity.
- Do not make code less readable to make it shorter.
- Do not merge concepts that mean different things just to make the code uniform.
- Do not keep two systems "just in case". Prove the old one is dead, then delete it.
- Preserve behavior, data compatibility and external contracts. If a change alters behavior, that is a product decision. Ask before making it.
- Keep each commit self-contained, with passing tests.

## Done criteria

The work is done when:

- each core business concept has one authoritative implementation;
- each core module has a clear responsibility and public interface;
- no unexplained parallel implementation of the same semantics remains;
- no unapproved circular dependency remains between core modules;
- business logic is decoupled from the UI, storage, framework and external services;
- a new feature can be built inside a clear module boundary;
- the architectural standards that matter have automated checks;
- all existing functionality, data compatibility and external contracts still hold.

Report what changed, what was deleted, which checks were added, and what remains in the task pool.
