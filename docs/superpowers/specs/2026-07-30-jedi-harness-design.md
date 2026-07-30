# Jedi Harness — Design

**Date:** 2026-07-30
**Status:** Approved, not yet implemented

A reusable personal harness for AI coding agents, distributed as a Claude Code plugin.
Synthesized from two working harnesses (Repo A, Repo B) and the doctrine
in `learn-harness-engineering` lectures L03, L05, L08.

---

## 1. Problem

Three of my repos each grew a harness independently. Each is strong in whichever subsystem
I happened to be obsessing over when I built it, and empty in the rest.

The three are private, so they appear here as **Repo A**, **Repo B**, and **Repo C**. Their
identities do not matter; the failure modes are the point, and they are ordinary enough that
you have probably shipped at least one of them yourself.

| Subsystem    | Repo A                 | Repo B                  | Repo C                     |
| ------------ | ---------------------- | ----------------------- | -------------------------- |
| Instructions | strong                 | most compact            | badly drifted              |
| State        | prose, drifted         | none                    | strongest (TASKS.md)       |
| Verification | strongest (hooks + CI) | weakest (none)          | medium (pre-commit)        |
| Scope        | convention only        | strongest (role limits) | strong (deps + guardrails) |
| Lifecycle    | **absent**             | **absent**              | **absent**                 |

Three specific failures this design must prevent, each observed in a real repo:

1. **Self-graded completion.** In all three repos the agent that writes the code also writes
   the "done" status. Repo B reports its own `pytest_tail`; Repo A writes prose evidence
   after the fact; Repo C flips `status: done` directly.
2. **Position drift.** Repo A's status checklist trails reality by ~250 issues.
   Repo C's `CLAUDE.md` opens with "Pre-implementation … no code, no `pyproject.toml`,
   no tests yet" while 16 tasks are done and 14 test files exist. Both drifted because
   position is **typed by hand in a second place**.
3. **No session close.** Grepping `handoff|clean state|end of session|next session` across all
   three returns nothing. Repo C shows the consequence: 12 modified files, a session
   stopped mid-task, no record of what was in flight.

**Goal:** one harness, versioned in one place, installable into any repo, that closes all three.

## 2. Non-goals

- Not a replacement for project-specific rules. `CLAUDE.md` content stays per-project.
- Not a model-selection or prompt-tuning tool.
- Not a CI system. It generates CI config; GitHub runs it.
- Not multi-user. Personal harness; collaboration surface stays GitHub Issues.

## 3. Architecture

Two artifacts. Split by _rate of change and blast radius_, not by file type.

### 3.1 Global layer — one skill

`~/.claude/skills/jedi-council/` — the single global entry point. Contains no harness logic,
so it cannot drift from the plugin. Its whole job:

1. Ensure the marketplace is registered on this machine.
2. Install `jedi-harness` into the project (scope `local`), recorded in `.claude/settings.json`.
3. Invoke `/temple`.

After bootstrap, `/jedi-council` convenes the council on a spec or issue (§5.2).

### 3.2 Plugin — everything else

Repo `jedi-harness`, which is itself a private marketplace.

```
jedi-harness/
├── .claude-plugin/marketplace.json
├── package.json          # bin: { force: plugins/jedi-harness/scripts/force.mjs } — see §7.4
└── plugins/jedi-harness/
    ├── .claude-plugin/plugin.json
    ├── agents/       quigon, yoda, anakin, windu, obiwan
    ├── skills/       padawan, inquisitor
    ├── hooks/        hooks.json + session-start, verify-before-push,
    │                 archives-gate, post-edit, git-guard
    ├── workflows/    trials.js, squadron.js
    ├── commands/     temple, archives, tractor-beam, carbonite
    ├── scripts/      force.mjs
    └── templates/    CLAUDE.md, archives.json, .holocron, adr, ci
```

Everything is referenced through `${CLAUDE_PLUGIN_ROOT}` — **nothing is copied into the
project**. Fixing `force.mjs` once fixes every project that upgrades.

`${CLAUDE_PLUGIN_ROOT}` and plugin-level `SessionStart` hooks are both confirmed available
(verified against the installed `superpowers@6.2.0` plugin).

### 3.3 The seam — `.holocron`

One per-project contract file. The only thing that makes a generic plugin work across
Python, Node, and Rust. Written by `/temple` from stack detection; **read by the hooks**
instead of hardcoding commands.

```ini
verify        = make verify          # full gate (push, land)
verify_quick  = uv run pytest -q     # per-feature gate
lint_edit     = uv run ruff check    # post-edit hook, single file
state         = archives.json
main_branch   = main
autonomy      = hold_position        # or punch_it
squadron_max  = 4
```

A Rust project differs only in the first three lines. Hooks, agents, and `force.mjs` are
identical.

### 3.4 Ownership

| Artifact                                                 | Lives in     | Updates propagate?             |
| -------------------------------------------------------- | ------------ | ------------------------------ |
| agents, skills, hooks, workflows, commands, `force.mjs`  | plugin       | yes, by version                |
| `.holocron`, `archives.json`, `CLAUDE.md`, ADRs, journal | project repo | no — must diverge              |
| templates used by `/temple`                              | plugin       | yes, but only for new projects |

Rule: if you can imagine fixing it in six months and wanting the fix everywhere → plugin.

### 3.5 Pinning

```json
// project/.claude/settings.json — committed
{ "enabledPlugins": { "jedi-harness@jedi-harness": true } }
```

Installs are recorded in `~/.claude/plugins/installed_plugins.json` with `version` and
`gitCommitSha`, scope `local` + `projectPath`. Production projects pin a tag; experiments
track `main`.

**Known limitation:** `known_marketplaces.json` and `installed_plugins.json` are _machine_
state, not repo state. A fresh clone on a new machine does not get the plugin automatically.
`/jedi-council` detects this and re-registers — one command, once per machine.

## 4. Naming

Star Wars theme throughout. Every name is semantic, not decorative.

| Name            | Is                 | Why                                                                                      |
| --------------- | ------------------ | ---------------------------------------------------------------------------------------- |
| `/jedi-council` | global skill       | single entry point                                                                       |
| `.holocron`     | project contract   | a holocron stores the knowledge a Jedi needs                                             |
| `archives.json` | state primitive    | _"If an item does not appear in our records, it does not exist"_ — L03's thesis verbatim |
| `force`         | gate script        | the mechanism doing the real work: `force verify F-012`                                  |
| `/temple`       | scaffold command   | erects the structure everything lives in                                                 |
| `/archives`     | status command     | read the records                                                                         |
| `/tractor-beam` | land command       | pulls branches into main, in order                                                       |
| `/carbonite`    | session close      | freeze state so the next session can revive it                                           |
| `trials.js`     | build workflow     | the Jedi Trials: yoda → anakin → windu → obiwan                                          |
| `squadron.js`   | branch train       | sequential formation, not a parallel charge                                              |
| `padawan`       | feature-flow skill | the path from task to passing                                                            |
| `inquisitor`    | audit skill        | hunts weakness                                                                           |

**Discovery-cost mitigation (required, per L03):** every command carries a plain-language
description line (`/tractor-beam — merge the branch squadron into main, in order`), and
`/temple` writes a six-line decoder table into the project's `CLAUDE.md`.

## 5. Agents and workflow

### 5.1 Role boundaries are enforced by tooling

Each agent is constrained by its `tools:` frontmatter, not by an instruction saying "don't".
This pattern is proven in Repo B's `sanson`.

| Agent  | Role            | `tools:`                            | Model  | Hard limit                                        |
| ------ | --------------- | ----------------------------------- | ------ | ------------------------------------------------- |
| quigon | spec → archives | Read, Grep, Glob, Write             | sonnet | writes only `archives.json`; never code           |
| yoda   | test-writer     | Read, Grep, Glob, Write, Edit, Bash | sonnet | may not write implementation                      |
| anakin | implementer     | Read, Grep, Glob, Write, Edit, Bash | sonnet | **may not edit, delete, skip, or xfail any test** |
| windu  | adversary       | Read, Grep, Glob, Bash              | sonnet | **no write tools at all**                         |
| obiwan | fixer           | Read, Grep, Glob, Write, Edit, Bash | sonnet | only windu's findings, one round                  |

anakin gets a legitimate channel to object: a `test_complaints[]` field in his return schema.
He can say a test is wrong without being able to touch it. (Adopted from Repo B.)

### 5.2 Council phase — 3 agents, concurrent

Gates the _issue_ before any code is written. The same personas act as lenses:

```
yoda-lens    (haiku)   testability  — can every acceptance criterion become a failing test?
anakin-lens  (haiku)   buildability — is scope concrete enough to build without guessing?
windu-lens   (sonnet)  risk         — violates a CLAUDE.md invariant? contradicts another spec?
```

Each returns exactly `{verdict: approve|revise, reason}`. Synthesis happens in the **main
thread**, not a fourth agent. Any `revise` → stop; the issue is still improved, but
implementation does not start.

### 5.3 Build phase — 4 agents, sequential

```
yoda    writes FAILING tests -> { test_files[], verify_tail }
anakin  makes them green     -> { files_touched[], verify_tail, test_complaints[] }
windu   hunts the diff       -> { verdict, findings[] }
obiwan  fixes, one round     -> { fixed[], skipped[]+reason, verify_tail }
```

`verify_tail` is **required by schema** — generic, sourced from `verify_quick` in
`.holocron`. An agent cannot return "it's green"; it must hand over output.

`verify_tail` is **not proof of passing**. It is a signal for humans and for windu. Only
`force verify` may set `passing` (§6.2).

Both phases respect the standing rule of **max 4 agents per run**.

### 5.4 quigon runs in its own phase

At `/temple` time and whenever specs change: reads `docs/spec/*.md` and generates
`archives.json` entries (id, behavior, verification, `not_started`). Features are seeded
**up front from the spec**, so back-pressure is meaningful from day one. Issues are created
from archive entries, not the reverse.

## 6. State

### 6.1 `archives.json`

L08's triple (behavior, verification, state), plus `deps`/`blocks` and per-feature
`guardrails` adopted from Repo C.

```json
{
  "spec_refs": ["docs/spec/2026-07-26-sprint1-spec.md"],
  "rules": {
    "single_active_feature": true,
    "status_written_by": "force.mjs — never by an agent"
  },
  "features": [
    {
      "id": "F-012",
      "title": "Outbox delivery retries on transient failure",
      "user_visible_behavior": "A failed outbox row is retried up to 3x, then parked.",
      "spec_ref": "§3.7",
      "issue": 42,
      "deps": ["F-009"],
      "blocks": ["F-015"],
      "guardrails": ["DO NOT add a new table — reuse outbox.attempts"],
      "paths": ["src/outbox.py", "tests/test_outbox_delivery.py"],
      "verification": ["uv run pytest tests/test_outbox_delivery.py -q"],
      "status": "not_started",
      "evidence": null
    }
  ]
}
```

Status values: `not_started` | `active` | `blocked` | `passing`.

`paths[]` lists the files this feature's behavior depends on. It is what makes staleness
detection deterministic: a `passing` feature goes `STALE` when a file under `paths` changed
after `evidence.sha`. This is Repo B's `[R4]` invariant (SHA diff ∩ references) applied to
the harness itself. Without it, staleness could only be all-or-nothing on every commit.

`evidence` is written only by the gate:

```json
"evidence": {
  "command": "uv run pytest tests/test_outbox_delivery.py -q",
  "exit_code": 0,
  "tail": "12 passed in 3.41s",
  "sha": "a1b2c3d",
  "at": "2026-07-28T09:14:22Z"
}
```

The `sha` binds proof to a commit, so "passing" has a shelf life rather than being a
permanent stamp.

### 6.2 Pass-state gating

L08: _"The agent can't directly change a feature's state to `passing`. It can only submit a
verification request. The harness executes the verification command and decides whether to
allow the transition."_

```sh
force next          # scheduler: highest-priority feature whose deps are all passing
force verify F-012  # runs verification[]; exit 0 -> write passing + evidence
                    #                      exit !0 -> status unchanged, failure to notes
force check         # integrity: passing without evidence? sha not an ancestor of HEAD? -> exit 1
force status        # derived position: back-pressure, in-flight, stale warnings
```

`force verify` is the **only writer** of `status: passing`.

Defense in depth, following Repo A's git-guard pattern ("layered defense, not a parser"):

| Layer                  | Mechanism                                                                                                               |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| PreToolUse Write\|Edit | content introducing `"status": "passing"` into `archives.json` → **exit 2, rejected**, message points to `force verify` |
| verify-before-push     | runs `force check`; invalid evidence blocks the push                                                                    |
| CI                     | `force check` as its own job — a server-side gate that `--no-verify` cannot skip                                        |
| `/tractor-beam`        | refuses to land a squadron containing features that are not `passing`                                                   |

Agents may still write `notes` and `test_complaints`. Only the transition to passing is locked.

### 6.3 Position is derived, never typed

There is no `STATE.md`. `force status` derives position from `archives.json` + `git rev-parse HEAD`:

```
main green as of a1b2c3d   (latest evidence: a1b2c3d — match)
back-pressure: 31 of 47 features not passing
in flight: F-012 (issue #42, branch squadron/issue-42, stage: windu)
STALE: F-009 passing at 9f8e7d6, but src/outbox.py changed since
next: F-013 (deps satisfied)
```

This closes failure #2 from §1. Derived state cannot go stale silently — on mismatch it
prints `STALE` rather than lying. The staleness check is Repo B's own `[R4]` invariant
(SHA diff ∩ references) turned on the harness itself.

The `SessionStart` hook runs `force status` automatically, making L05's clock-in a mechanism
rather than an instruction.

### 6.4 What cannot be derived

```
docs/decisions/NNNN-<title>.md   ADR — the "why" that compaction destroys (L05)
docs/journal/YYYY-MM-DD.md       session detail, on demand
```

No index file for either: `ls docs/journal/` and `git log` already are the index. Per
`memory-persistence-pattern.md`: _derivable content doesn't belong in memory_.

GitHub Issues remain the collaboration surface and the loop queue. The issue number is a
field on the archive entry, not a second source of truth.

## 7. Verification and lifecycle

### 7.1 Hooks

All in `plugins/jedi-harness/hooks/hooks.json`, referenced via `${CLAUDE_PLUGIN_ROOT}`.

| Hook                    | Trigger                   | Action                                                             |
| ----------------------- | ------------------------- | ------------------------------------------------------------------ |
| SessionStart            | `startup\|clear\|compact` | `force status` — position, back-pressure, STALE warnings           |
| PreToolUse Bash         | every command             | git guard: block force-push and secret staging                     |
| PreToolUse Bash         | `git push:*`              | run `verify` from `.holocron` **plus `force check`**; red → exit 2 |
| PreToolUse Write\|Edit  | file is `archives.json`   | reject content setting `"status": "passing"`                       |
| PostToolUse Write\|Edit | code file                 | run `lint_edit` on that file; findings fed back                    |

The first three are proven in Repo A. The fourth is what makes pass-state gating real.

### 7.2 `/carbonite` — session close

The routine absent from all three repos:

```
1. force check                        -> integrity; failure = stop, do not close dirty
2. force status                       -> final position
3. write docs/journal/YYYY-MM-DD.md   -> what, why, what is unfinished
4. new ADR if an architectural decision was made
5. commit; name anything unfinished explicitly in the journal
6. report: what is green, what is in flight, next step
```

Step 3 precedes step 5 — the **two-step save** invariant. A crash in between leaves an
orphaned journal file while `archives.json` stays consistent; the reverse would produce a
lying record.

### 7.3 Generated CI

`/temple` writes one job per workspace plus one mandatory job:

```yaml
jobs:
  archives: # server-side gate, cannot be skipped
    - run: npx --yes github:<owner>/jedi-harness#<ref> force check
  verify-<workspace>: # one job PER workspace, from stack detection
    - run: <verify_quick for that workspace>
```

### 7.4 How `force` is invoked

`force` must run in two places with different availability, so it has two invocation paths
over **one** source file:

| Context                      | Invocation                                                | Plugin present? |
| ---------------------------- | --------------------------------------------------------- | --------------- |
| Hooks, commands, local shell | `node "${CLAUDE_PLUGIN_ROOT}/scripts/force.mjs" <cmd>`    | yes             |
| CI (GitHub runner)           | `npx --yes github:<owner>/jedi-harness#<ref> force <cmd>` | **no**          |

CI runners have no Claude Code and therefore no `${CLAUDE_PLUGIN_ROOT}`. To keep a single
source of truth, the `jedi-harness` repo root carries a `package.json` declaring
`"bin": { "force": "plugins/jedi-harness/scripts/force.mjs" }`, making it directly
`npx`-able from git at a pinned ref. `force.mjs` therefore must depend only on Node
built-ins — no npm dependencies, no plugin-relative imports.

`/temple` pins `<ref>` in the generated workflow to the same version recorded in
`.claude/settings.json`, so CI and the local hooks always run identical logic. Vendoring a
copy of the script into each project was rejected: copies do not receive fixes, which is the
exact failure mode this harness exists to prevent.

Two audit findings are designed out here: **`verify` must cover every workspace** (in Repo A
the aggregate target silently omits one workspace — the one where all recent work happened),
and **CI must mirror the local verification target one-for-one** (Repo A's CI has no job for
that same workspace; Repo B has no CI at all while merging automatically).

## 8. Branch strategy — the squadron

```
preflight:  main green? shared scaffolding landed? if not -> STOP
base = main
for each issue (max squadron_max = 4):
    cut branch from `base`, not from main
    council -> build -> commit -> push -> PR --base <base>
    commit message uses "Refs #n", never "Closes #n"
    base = this branch
main is never touched by an agent
```

Because each branch is cut from the previous one, issue #3 already contains #1 and #2's
commits, so **intra-squadron conflicts are structurally impossible**. Parallel fan-out from a
shared base is forbidden — that is what produced Repo A's "6 of 8 PRs conflicted".

Landing is `/tractor-beam`: merge in order, verify green at each step, stop at the first
failure. Merge order becomes a mechanism instead of a note in a PR body.

Default autonomy is `hold_position`: agents work through PR creation and never merge.
`punch_it` (auto-merge on green CI) is opt-in per project via `.holocron`, and requires
branch protection with a required check.

## 9. Bootstrap

**Once per machine:**

```
/plugin marketplace add https://github.com/<owner>/jedi-harness.git
```

**Per new project:**

```
/jedi-council
  1. marketplace registered? if not, report the command
  2. install jedi-harness (scope local), record in .claude/settings.json
  3. invoke /temple
```

`/temple` detects the stack and writes: `.holocron`, `CLAUDE.md` (skeleton + decoder table;
the footgun section is **deliberately empty**), `archives.json` (empty, awaiting quigon),
`docs/decisions/0001-<title>.md`, `docs/journal/`, CI, `.claude/settings.json`.

quigon then seeds `archives.json` from `docs/spec/*.md`.

**Deliberately not templated:** the footgun list, the domain glossary, and ADR content. Those
are earned per project. Copying them would make agents obey rules that do not apply and would
destroy the signal of which rules are live.

## 10. Acceptance criteria

L05 supplies a testable metric: **rebuild cost under 3 minutes**.

1. A fresh session, given only the repo, answers L03's five Fresh Session Test questions and
   starts work within 3 minutes. If `/archives` is not sufficient for that, the design failed.
2. An agent cannot set `status: passing`. Attempting a direct edit is rejected by the hook;
   bypassing the hook is caught by `force check` in CI.
3. `force status` never disagrees with reality: on mismatch it prints `STALE`.
4. The same plugin drives a Python/uv, a Node, and a Rust project with no change other than
   `.holocron`.
5. `/carbonite` leaves a repo where the next session needs no manual repair.
6. A 4-issue squadron lands via `/tractor-beam` with zero merge conflicts.

## 11. Deferred

- Migrating Repo A, Repo B, and Repo C onto the plugin. Extraction should happen
  _after_ Repo A's `verify` gap and Repo B's missing CI are fixed, so the template does
  not inherit those holes.
- Unattended overnight operation (`/loop` integration).
- Any harness support for parallel fan-out. Forbidden by default; revisit only with a
  demonstrated disjoint-file guarantee.
