# pipeline

Multi-agent TDD dev pipeline for Claude Code.

`/pipeline <feature>` → Planner + Reviewer + Critic debate → Human review → TestMaker → Executor + Code Reviewer loop → auto test run with retry.

---

## What it does

```
/pipeline add user auth with JWT

Stage 1  Planner writes plan → Reviewer + Critic debate (parallel) → revise if needed
Stage 2  You review the plan → Approve / Edit / Abort
Stage 3  TestMaker writes failing tests (TDD red phase)
Stage 4  Executor implements → Code Reviewer approves or sends back
Stage 5  Tests run automatically → pass = done, fail = retry Stage 4
```

All state lives in `./workflow/` files. Pipeline resumes from where it left off if interrupted.

---

## Install

### Option 1 — Claude Code plugin (recommended)

**Step 1.** Add marketplace to `~/.claude/settings.json`:

```json
{
  "extraKnownMarketplaces": {
    "pipeline": {
      "source": {
        "source": "github",
        "repo": "YOUR_GITHUB_USERNAME/pipeline"
      }
    }
  },
  "enabledPlugins": {
    "pipeline@pipeline": true
  }
}
```

**Step 2.** Restart Claude Code. Plugin loads automatically.

---

### Option 2 — Local clone

**Step 1.** Clone the repo:

```bash
git clone https://github.com/YOUR_GITHUB_USERNAME/pipeline ~/.claude/plugins/marketplaces/pipeline
```

**Step 2.** Add to `~/.claude/settings.json`:

```json
{
  "extraKnownMarketplaces": {
    "pipeline": {
      "source": {
        "source": "directory",
        "path": "/home/YOUR_USERNAME/.claude/plugins/marketplaces/pipeline"
      }
    }
  },
  "enabledPlugins": {
    "pipeline@pipeline": true
  }
}
```

**Step 3.** Restart Claude Code.

---

### Option 3 — Manual (no plugin system)

Copy files directly:

```bash
git clone https://github.com/YOUR_GITHUB_USERNAME/pipeline /tmp/pipeline-plugin

# skill
cp -r /tmp/pipeline-plugin/pipeline/skills/pipeline ~/.claude/skills/

# agents
cp /tmp/pipeline-plugin/pipeline/agents/*.md ~/.claude/agents/

# hooks
mkdir -p ~/.claude/hooks/pipeline
cp /tmp/pipeline-plugin/pipeline/hooks/*.js ~/.claude/hooks/pipeline/
```

Add hooks to `~/.claude/settings.json`:

```json
{
  "hooks": {
    "UserPromptSubmit": [
      {
        "hooks": [{
          "type": "command",
          "command": "node \"/home/YOUR_USERNAME/.claude/hooks/pipeline/01-prompt-submit.js\"",
          "timeout": 10
        }]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "Write",
        "hooks": [{
          "type": "command",
          "command": "node \"/home/YOUR_USERNAME/.claude/hooks/pipeline/post-executor-testrun.js\"",
          "timeout": 10
        }]
      }
    ]
  }
}
```

---

## Usage

```bash
# basic
/pipeline add dark mode toggle to settings page

# with retry limit
/pipeline retry=3 refactor auth module to use repository pattern
```

### Resume interrupted pipeline

Pipeline state lives in `./workflow/`. If interrupted mid-run, just run `/pipeline` again with the same feature — it picks up from the last completed stage.

### Abort

At Stage 2 (human review), choose **Abort** to stop and clear state.

---

## Workflow files

```
./workflow/
  request.md              feature request text
  plan.md                 implementation plan (planner output)
  review.md               plan review (reviewer verdict)
  critic.md               adversarial critique (critic verdict)
  hitl_approved.md        written on human approval → triggers Stage 3
  convention.md           project conventions (accumulated by executor)
  interpreter_skills.md   language/framework tips (accumulated by testmaker)
  codebase_structure.md   structure notes (accumulated by executor)
  patterns.md             code patterns (accumulated by executor)
  error_log.md            last test failure output (written on fail → read by executor)
  code_review.md          code review result (APPROVE triggers test run)
  tests/                  test files written by testmaker
  scripts/
    test.sh               test run command
```

---

## Agent models

Each agent uses a different model optimized for its role:

| Agent | Model | Role |
|-------|-------|------|
| `pipeline-planner` | Opus | Architecture decisions |
| `pipeline-critic` | Opus | Adversarial review |
| `pipeline-plan-reviewer` | Sonnet | Plan completeness check |
| `pipeline-testmaker` | Sonnet | TDD test writing |
| `pipeline-executor` | Sonnet | Implementation |
| `pipeline-code-reviewer` | Haiku | Fast pattern matching |

---

## Requirements

- Claude Code with plugin support
- Node.js (for hooks)
- `context7` MCP recommended for executor (library docs lookup):
  ```bash
  claude mcp add context7 -- npx -y @upstash/context7-mcp
  ```
