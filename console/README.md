# QA Playbook Console

A local page where you design the agent workflow, start a run from a pasted user story, watch each agent work, and approve every step before the next one starts.

```bash
node console/server.mjs
```

Then open <http://localhost:4300>. It needs no `npm install`; only the playbook tests need Playwright (`cd playbook && npm install`).

## The four tabs

| Tab | What you do there |
|---|---|
| **Runs** | Paste a user story, pick the app version and **Simulate** or **Live**, and start. Each step's **Result** tab shows what it made (the plan, the test cases as a table, the test results, the drafted bugs), next to its live log and files. **Report** at the top shows the whole run on one page: story, test cases with their pass or fail on this Mac and on GitHub, failures with screenshots, and defects. At an approval gate you **Approve and continue** or **Send back** with feedback, to this step or any earlier one; every step after it then runs again. You can also pause, stop, retry or skip. |
| **Workflow** | The flow diagram. Click a step to change its agent, task, **Runs after** (order; steps after the same step run side by side), approval gate, expected outputs and automatic send-back. Add, delete and reorder steps. Saved in `playbook/workflows/*.json`. |
| **Agents** | Each agent's instructions, model, tools and the shell commands it may run. Saved in `.claude/agents/*.md`, so Claude Code uses the same agents. |
| **Defects** | Bugs published when you approve a triage step. Change their status here. Saved in `playbook/defects/defects.json`, with fields that map onto Jira. |

The two buttons at the top right start or stop ShopLab (the app under test, on port 4100) and check that Claude Code is signed in.

## Simulate and Live

- **Simulate** writes the same fixed sample files every time and uses no Claude. Use it to try the workflow and the buttons. The samples don't follow your story, and **feedback changes nothing**: no agent reads it. Click **Redo in Live** at the top of a run (or tick the Live box when you send back) to run every step again with Claude, keeping the feedback you gave.
- **Live** starts each agent with `claude -p --agent <name>` in this folder. Edits are auto-accepted, and only the commands listed for that agent are allowed; anything else is blocked. Claude Code must be signed in: run `claude` in Terminal and type `/login`.

When you send work back, the agent gets your feedback in its prompt, together with its earlier output to update. If you write the feedback on one step but send it to an earlier one (for example, at the test cases you send "cover negative cases" to the plan), both steps get it. The agent's summary then says how it handled each item.

Agents run tests with `node playbook/tools/run-tests.mjs --tests=<STORY-ID>`, never with `cd playbook && SHOPLAB_RELEASE=… npx playwright test`: Claude Code blocks commands that start with `cd` chains or `VAR=value` settings, and nobody is there to approve them. The tool takes the ShopLab version from the console.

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

## Step 6 runs the tests twice: on this Mac and on GitHub

In a Live run, the pipeline step first runs the story's tests on this Mac. Then it runs
`node playbook/tools/github-run.mjs`, which:

1. commits the current `playbook/` and `poc/shoplab/` files to the branch `playbook/<STORY-ID>`, never to main, and without touching your working folder;
2. starts the **Playbook tests** workflow on that branch with the run's ShopLab version and switches;
3. waits until it finishes (usually 1 to 2 minutes) and downloads the report into `results/github/`.

`results/summary.md` then compares the two runs and links the GitHub run. The triage step uses both.

It needs the GitHub CLI signed in (`gh auth status`) and an `origin` remote on GitHub.
To run only on this Mac, open **Workflow**, click the pipeline step and delete the GitHub lines from its task.
Simulate mode never pushes; it writes a sample `results/github/summary.md`.

You can also use the tool by hand, for example:

```bash
node playbook/tools/github-run.mjs --story=smoke --release=v1 --switches=B01,CX9 --out=/tmp/gh-smoke
```

Add `--dry-run` to see what it would push without pushing.

## Files

| File | Job |
|---|---|
| `console/server.mjs` | HTTP server and API (localhost only) |
| `console/lib/engine.mjs` | Runs steps in order, approval gates, send-backs, live and simulated agents, ShopLab |
| `console/lib/store.mjs` | Reads and writes agents, workflows and defects; checks workflows |
| `console/lib/simulate.mjs` | Sample outputs for Simulate mode |
| `console/public/` | The page (plain HTML, CSS and JavaScript) |
