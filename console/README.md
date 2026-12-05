# QA Playbook Console

A local page where you design the agent workflow, start a run from a pasted user story, watch each agent work, and approve every step before the next one starts.

```bash
node console/server.mjs
```

Then open <http://localhost:4300>. It needs no `npm install`; only the playbook tests need Playwright (`cd playbook && npm install`).

## The four tabs

| Tab | What you do there |
|---|---|
| **Runs** | Paste a user story, pick the app version and **Simulate** or **Live**, and start. Each step shows its live log, summary and output files. At an approval gate you **Approve and continue** or **Send back** with feedback, to this step or any earlier one; every step after it then runs again. You can also pause, stop, retry or skip. |
| **Workflow** | The flow diagram. Click a step to change its agent, task, **Runs after** (order; steps after the same step run side by side), approval gate, expected outputs and automatic send-back. Add, delete and reorder steps. Saved in `playbook/workflows/*.json`. |
| **Agents** | Each agent's instructions, model, tools and the shell commands it may run. Saved in `.claude/agents/*.md`, so Claude Code uses the same agents. |
| **Defects** | Bugs published when you approve a triage step. Change their status here. Saved in `playbook/defects/defects.json`, with fields that map onto Jira. |

The two buttons at the top right start or stop ShopLab (the app under test, on port 4100) and check that Claude Code is signed in.

## Simulate and Live

- **Simulate** writes clearly marked sample files and uses no Claude. Use it to try the workflow, approvals and send-backs.
- **Live** starts each agent with `claude -p --agent <name>` in this folder. Edits are auto-accepted, and only the commands listed for that agent are allowed; anything else is blocked. Claude Code must be signed in: run `claude` in Terminal and type `/login`.

## Where a run's files go

```
playbook/runs/<STORY-ID>/
  story.md            the story you pasted
  run.json            step states, feedback and history (the console's own record)
  logs/               each step's log, plus the raw Claude output stream for live steps
  plan.md, test-cases.json, locator-report.md, scripts-report.md, review.md,
  results/, triage.md, defects-draft.json     written by the agents
```

Shared outputs live in `playbook/locators/`, `playbook/pages/`, `playbook/tests/<STORY-ID>/` and `.github/workflows/`.

## Files

| File | Job |
|---|---|
| `console/server.mjs` | HTTP server and API (localhost only) |
| `console/lib/engine.mjs` | Runs steps in order, approval gates, send-backs, live and simulated agents, ShopLab |
| `console/lib/store.mjs` | Reads and writes agents, workflows and defects; checks workflows |
| `console/lib/simulate.mjs` | Sample outputs for Simulate mode |
| `console/public/` | The page (plain HTML, CSS and JavaScript) |
