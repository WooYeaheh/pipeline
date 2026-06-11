---
name: pipeline
description: Multi-agent dev pipeline — Planner/Reviewer/Critic debate → Human-in-the-loop → TestMaker → Executor/Reviewer loop with auto-retry on test failure
user-invocable: true
triggers:
  - /pipeline
---

# Dev Pipeline

Invoke: `/pipeline [retry=N] <feature request>`

You orchestrate ALL stages yourself. No hooks drive stage transitions.
Read `./workflow/` files to determine current state. Resume from wherever the pipeline left off.

---

## Agent Roster

| subagent_type | Stage |
|---|---|
| `pipeline-planner` | 1 — draft/revise plan |
| `pipeline-plan-reviewer` | 1 — review plan (parallel) |
| `pipeline-critic` | 1 — critique plan (parallel) |
| `pipeline-testmaker` | 3 — write failing tests |
| `pipeline-executor` | 4 — implement feature |
| `pipeline-code-reviewer` | 4 — review implementation |

---

## Startup

1. Parse `retry=N` from prompt if present. Default: unlimited.
2. Save feature text to `./workflow/request.md` (overwrite if exists).
3. Determine resume point by checking which workflow files exist (see Stage logic below).

---

## Stage 1 — Planning

**Enter when:** `./workflow/plan.md` missing, OR re-entering after REVISE.

1. Spawn `pipeline-planner` — reads `request.md`, `plan.md` (if exists), `review.md`, `critic.md` → writes `plan.md`
2. Spawn `pipeline-plan-reviewer` AND `pipeline-critic` IN PARALLEL — both read `request.md`, `plan.md`
   - reviewer writes `review.md`
   - critic writes `critic.md`
3. Read `review.md` and `critic.md`.
4. Both end with `Verdict: APPROVE` → proceed to Stage 2.
5. Either ends with `Verdict: REVISE` → re-spawn `pipeline-planner` incorporating issues. Max 2 planning rounds total. After round 2, proceed regardless.

---

## Stage 2 — Human Review

**Enter when:** `plan.md` exists, `./workflow/hitl_approved.md` missing.

1. Read `plan.md`. Present summary to user.
2. Call `AskUserQuestion`:
   - "Approve — proceed to test writing"
   - "I have changes" (Other field)
   - "Abort"
3. **Approve** → write `./workflow/hitl_approved.md` → Stage 3
4. **Changes** → re-spawn `pipeline-planner` with original plan + user feedback → back to Stage 1 step 2
5. **Abort** → delete `./workflow/request.md` and stop. Tell user pipeline aborted.

---

## Stage 3 — Test Design

**Enter when:** `hitl_approved.md` exists, `./workflow/scripts/test.sh` missing.

1. Spawn `pipeline-testmaker` — reads `plan.md`, `convention.md`, `interpreter_skills.md` → writes test files to `./workflow/tests/`, writes `./workflow/scripts/test.sh`
2. Confirm `./workflow/scripts/test.sh` exists before proceeding.

---

## Stage 4 — Implementation

**Enter when:** `test.sh` exists, `./workflow/code_review.md` missing OR re-entering after test failure.

1. If `./workflow/error_log.md` exists, pass error context to executor.
2. Spawn `pipeline-executor` — reads `plan.md`, `convention.md`, `interpreter_skills.md`, `error_log.md`
3. Spawn `pipeline-code-reviewer` — reads `plan.md`, `convention.md`, `codebase_structure.md`, `patterns.md` → writes `code_review.md`
4. Read `code_review.md`.
5. Ends with `Verdict: APPROVE` → Stage 5.
6. Ends with `Verdict: REVISE` → delete `code_review.md`, increment retry count. If retryCount < maxRetry (or unlimited) → back to step 2. Else → report failure and stop.

---

## Stage 5 — Test Run

**Triggered automatically by hook** after `code_review.md` is written with `Verdict: APPROVE`.
The hook reads `./workflow/scripts/test.sh` and runs it via Bash.

- Exit 0 → pipeline complete. Report success.
- Exit non-0 → write stderr/stdout to `./workflow/error_log.md`. Delete `code_review.md`. Increment retry count. If retryCount < maxRetry → Stage 4. Else → report failure, leave files on disk.

---

## Rules

- Use `subagent_type` when spawning — loads system prompt from `~/.claude/agents/<name>.md`
- Agents read `./workflow/` files directly — do NOT paste file contents into agent prompts
- Track retry count in conversation context
- All `./workflow/` paths are relative to the current working directory
