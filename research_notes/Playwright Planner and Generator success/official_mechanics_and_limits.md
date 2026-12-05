# Playwright Test Agents (Planner and Generator; Healer where relevant): official mechanics, changes 1.56 to 1.64, and reported limits (as of 26 Oct 2026)

Method note:
- Primary sources were read directly through the GitHub API on 2026-10-26. These were the agent definitions and MCP tool source on `main`, the `v1.56.0` tag versions for comparison, commit histories, the docs sources, and about 50 issues with their maintainer comments. Little was taken from secondary write-ups.
- "Current" means `main` on 2026-10-26. The latest release then was v1.64.1 (2026-10-14).
- Release dates: v1.56.0 2025-10-06; v1.56.1 2025-10-17; v1.57.0 2025-11-25; v1.58.0 2026-01-23; v1.59.0 2026-04-01; v1.60.0 2026-05-11; v1.61.0 2026-06-15; v1.62.0 2026-07-24; v1.63.0 2026-09-04; v1.64.0 2026-10-07. — [GitHub releases](https://github.com/microsoft/playwright/releases)
- Maintainer and docs statements are paraphrased, with one short direct quote, because of quoting limits. Each paraphrase links to the comment thread.
- Nothing was installed or run. "Inferences" are my reading of the code, not observed behaviour.

---

## Q1. What exactly do the Planner and Generator do: inputs, outputs, MCP tools, live verification, locator choice and assertions?

### Takeaway
Both agents are short Markdown prompts. They drive a real browser that lives *inside a paused Playwright Test run of the seed test*, through a dedicated `playwright-test` MCP server (`npx playwright run-test-mcp-server`).
- **Planner:** explores the app from the seed state and then calls `planner_save_plan`. That tool renders a structured JSON plan into a fixed Markdown format under `specs/`.
- **Generator:** replays one plan scenario step by step. It uses `browser_*` action tools and four `browser_verify_*` assertion tools, each tagged with an `intent`. The MCP server records the Playwright code each tool emitted, `generator_read_log` hands that log back, and the LLM then writes the final file with `generator_write_test`. That tool writes whatever code the LLM supplies, with no compile, lint or run step.
- **Locators:** these are not chosen by the LLM. Playwright's own selector generator (`Locator.normalize`, the same engine as codegen) produces them in the priority test-id, then role+name, then placeholder, label, alt, text, title, then CSS.
- **Assertions:** only four kinds are verified live: role/text visibility, list aria snapshot, input value and checked state.

### Cited Findings

#### Architecture: one MCP server, browser inside the test runner
- The docs describe three agents that can be used independently, in sequence, or chained:
  - **planner:** explores the app and produces a Markdown test plan.
  - **generator:** transforms the plan into Playwright Test files.
  - **healer:** runs the suite and repairs failing tests.

  The docs describe agent definitions as bundles of instructions plus MCP tools that must be regenerated after every Playwright update. — [playwright.dev/docs/test-agents](https://playwright.dev/docs/test-agents) ([source](https://github.com/microsoft/playwright/blob/main/docs/src/test-agents-js.md))
- All loops point at one MCP server named `playwright-test`, launched as `npx playwright run-test-mcp-server`. On Windows the Claude and Codex configs use `cmd /c npx ...`. — [generateAgents.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/agents/generateAgents.ts)
- `run-test-mcp-server` is a **hidden** CLI command. Its options are `--headless`, `-c/--config`, `--host` and `--port` (SSE/HTTP transport). — [program.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/program.ts)
- The server exposes:
  - the planner tools (`planner_setup_page`, `planner_save_plan`, `planner_submit_plan`);
  - the generator tools (`generator_setup_page`, `generator_read_log`, `generator_write_test`);
  - the test tools (`test_list`, `test_run`, `test_debug`);
  - every core `browser_*` tool, wrapped.

  For tools of type `action`, `assertion` or `input`, the wrapper adds a required `intent` string, described in the schema as the test step description. Browser tool calls are forwarded over IPC into the paused test worker. — [testBackend.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/mcp/test/testBackend.ts); [browserBackend.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/mcp/test/browserBackend.ts)
- **How the seed runs:**
  - `planner_setup_page` and `generator_setup_page` run the seed test with global setup, `pauseAtEnd: true`, `timeout: 0`, `workers: 1` and reporters disabled.
  - The browser is headed unless `CI` is set, or the OS is Linux with no `DISPLAY`. `--headless` forces headless.
  - The tool succeeds only when the test reaches the "paused" state. A seed that finishes without pausing returns "seed test not found".

  — [testContext.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/mcp/test/testContext.ts)
- When the seed pauses, the server returns the URL, title and `page.ariaSnapshot({ mode: 'ai' })` YAML with `[ref=eN]` handles for every page. If the seed failed, it also returns the errors and console errors plus a "try recovering" task. The in-test browser backend is created with `capabilities: ['testing']`. — [browserBackend.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/mcp/test/browserBackend.ts)
- The docs add that running the seed executes global setup, project dependencies, and all fixtures and hooks. The seed also serves as the example for generated tests (for instance its `./fixtures` import). — [docs](https://playwright.dev/docs/test-agents)
- **Seed resolution:**
  - If no seed is given, the server uses the first file in the project whose basename contains `seed`.
  - Otherwise it creates `tests/seed.spec.ts`, which is an empty `test('seed')` inside a `describe`.
  - The project is the first top-level project unless `project` is passed.

  — [seed.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/mcp/test/seed.ts)

#### Planner
- **Inputs (docs):** a clear request (the docs example asks for a guest-checkout plan), a seed test, and an optional PRD. **Output:** a Markdown plan in `specs/`. — [docs](https://playwright.dev/docs/test-agents)
- **Definition** ([playwright-test-planner.agent.md](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/agents/playwright-test-planner.agent.md)):
  - Front matter: `model: sonnet`, `color: green`.
  - Tools: `search`; the `playwright-test/` tools `browser_click`, `browser_close`, `browser_console_messages`, `browser_drag`, `browser_evaluate`, `browser_file_upload`, `browser_handle_dialog`, `browser_hover`, `browser_navigate`, `browser_navigate_back`, `browser_network_request(s)`, `browser_press_key`, `browser_run_code_unsafe`, `browser_select_option`, `browser_snapshot`, `browser_take_screenshot`, `browser_type` and `browser_wait_for`; and `planner_setup_page` and `planner_save_plan`.
  - It has **no `edit` tool and no `browser_tabs`**.
- **Instructions** (paraphrased from the same file):
  - Call `planner_setup_page` once first.
  - Explore through snapshots and avoid screenshots unless necessary.
  - Explore the interface thoroughly, including all interactive elements and forms.
  - Map primary journeys and user types.
  - Cover the happy path, edge and boundary cases, and error and validation cases, including negative tests.
  - Each scenario has a title, steps, expected outcomes, an assumed **blank/fresh starting state**, and success/failure criteria.
  - Scenarios must be independent and runnable in any order.
  - Submit through `planner_save_plan`.

  The prompt has no step budget, no rule on destructive actions, no guidance on credentials or test data, and no instruction to read source code or a PRD beyond what the user attaches.
- **`planner_save_plan` schema** ([plannerTools.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/mcp/test/plannerTools.ts)):
  - Fields: `name`, `fileName` (must resolve inside the workspace root), `overview`, and `suites[]`. Each suite has `{ name, seedFile, tests[] }`; each test has `{ name, file, steps[] }`; each step has `{ perform?, expect[] }`.
  - The tool renders fixed Markdown: `# name`, `## Application Overview`, `## Test Scenarios`, `### i. Suite`, `**Seed:**`, `#### i.j. Test`, `**File:**`, `**Steps:**`, then numbered steps with `- expect:` bullets.
  - A sibling `planner_submit_plan` returns the same JSON without writing a file. It is not in the planner's tool list.
- **Docs example is stale.** The docs page still shows the v1.56 plan format, with a separate "**Expected Results:**" list per scenario. The current tool emits per-step `- expect:` bullets and a `**File:**` line per test. — [docs source](https://github.com/microsoft/playwright/blob/main/docs/src/test-agents-js.md) vs [plannerTools.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/mcp/test/plannerTools.ts)

#### Generator
- **Inputs (docs):** a Markdown plan from `specs/`. **Output:** tests under `tests/`. The docs say it verifies selectors and assertions live while performing the scenarios, and admit that generated tests may contain initial errors for the Healer to fix. — [docs](https://playwright.dev/docs/test-agents)
- **Definition** ([playwright-test-generator.agent.md](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/agents/playwright-test-generator.agent.md)):
  - Front matter: `model: sonnet`, `color: blue`.
  - Tools: `search`; the browser tools `browser_click`, `browser_drag`, `browser_evaluate`, `browser_file_upload`, `browser_handle_dialog`, `browser_hover`, `browser_navigate`, `browser_press_key`, `browser_select_option`, `browser_snapshot`, `browser_type` and `browser_wait_for`; the assertion tools `browser_verify_element_visible`, `browser_verify_list_visible`, `browser_verify_text_visible` and `browser_verify_value`; and `generator_read_log`, `generator_setup_page` and `generator_write_test`.
  - It has **no `edit`, `browser_tabs`, `browser_navigate_back`, `browser_fill_form` or `browser_run_code_unsafe`**.
  - The server itself does expose `browser_tabs`, `browser_fill_form` and others with `intent`. — [tests/mcp/generator.spec.ts](https://github.com/microsoft/playwright/blob/main/tests/mcp/generator.spec.ts)
- **Workflow** (paraphrased from the agent file):
  1. Take the plan for one scenario and call `generator_setup_page`.
  2. Execute every step and verification live with a tool, using the step text as `intent`.
  3. Call `generator_read_log`.
  4. Call `generator_write_test` immediately afterwards.

  Rules for the file: a single test per file; an fs-friendly file name; a `describe` matching the top-level plan item; a test title matching the scenario; a step-text comment before each step; and the best practices from the log. A `// spec:` / `// seed:` header is shown in the example.
- **The "journal" is the live-verification mechanism** ([testContext.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/mcp/test/testContext.ts), [generatorTools.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/mcp/test/generatorTools.ts)):
  - `generator_setup_page(plan, project?, seedFile?)` creates a `GeneratorJournal`.
  - Every forwarded browser tool call that carries `intent` and **succeeds** with a `code` payload is logged as a step: the title is the intent and the body is the emitted Playwright code. Failed calls are not logged.
  - `generator_read_log` returns the plan, the seed file and its full content, the steps, and a fixed "Best practices" block. That block says: do not improvise or add unrequested directives; use clear assertions; use the reliable locators in the log; use local variables for reused locators; use waiting assertions. It also says NEVER use `page.waitForLoadState()`, `page.waitForNavigation()`, `page.waitForTimeout()` or `page.evaluate()`.
- **`generator_write_test(fileName, code)`** writes the LLM-supplied `code` verbatim if the path is inside some project's `testDir`, and otherwise errors. It does **not** compare the code with the journal, type-check, lint or run it. Both file-writing MCP tools (`generator_write_test`, `planner_save_plan`) are declared `type: 'readOnly'` in their schemas. — [generatorTools.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/mcp/test/generatorTools.ts); [plannerTools.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/mcp/test/plannerTools.ts)
- **Raw file edits are deliberately disabled.** A maintainer (yury-s) explained that `edit` was intentionally removed from the Generator in favour of `generator_write_test`. — [#37818](https://github.com/microsoft/playwright/issues/37818)

#### Locator selection (source-verified)
- How a target becomes code:
  - Action tools take a `target`, which is a snapshot ref like `e5`, or (since March 2026) a selector or locator string in any language.
  - A ref is resolved with `page.getByRef(ref)`, optionally `.describe(element)`, then **`locator.normalize()`**. The emitted code uses the normalized selector.
  - A non-ref target is used as-is after parsing, with `testIdAttribute` honoured.

  — [tab.ts `targetLocators`](https://github.com/microsoft/playwright/blob/main/packages/playwright-core/src/tools/backend/tab.ts); [feat: support non-ref selectors in mcp and cli (#39581)](https://github.com/microsoft/playwright/pull/39581)
- The `Locator.normalize()` docs (since v1.59) say it returns a best-practice locator that prefers test ids, aria roles and other user-facing attributes over CSS selectors. They also say turning a ref into locator code this way matches what `codegen` does. — [class-locator.md](https://github.com/microsoft/playwright/blob/main/docs/src/api/class-locator.md); [playwright.dev Locator.normalize](https://playwright.dev/docs/api/class-locator#locator-normalize)
- Under the hood, `resolveSelector` calls the injected `generateSelector` with the configured test-id attribute name, and handles iframes by chaining `enter-frame`. — [frames.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright-core/src/server/frames.ts); [injectedScript.ts](https://github.com/microsoft/playwright/blob/main/packages/injected/src/injectedScript.ts)
- **Generator cost scores** (lower is preferred): `testIdAttribute` 1; other `data-test*` 2; role+name 100; placeholder 120; label 140; alt 160; text 180; title 200; text-regex 250; CSS id 500; role without name 510; CSS input type/name 520; CSS tag 530; nth 10,000; CSS fallback 10,000,000. "Exact" variants add +5. — [selectorGenerator.ts](https://github.com/microsoft/playwright/blob/main/packages/injected/src/selectorGenerator.ts)
- The bundled CLI skill states the same intent: generated code uses role-based locators when possible. — [test-generation.md](https://github.com/microsoft/playwright/blob/main/packages/playwright-core/src/tools/skills/playwright-cli/references/test-generation.md)

#### Assertions (source-verified)
The four `testing`-capability verify tools check the condition **at generation time**. They return an error and log nothing if it fails. — [verify.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright-core/src/tools/backend/verify.ts)

| Tool | What it checks live | Code it emits |
|---|---|---|
| `browser_verify_element_visible(role, accessibleName)` | Searches all frames with `getByRole(role, {name})` and requires count > 0 | normalized `assertVisible` (`expect(...).toBeVisible()`) |
| `browser_verify_text_visible(text)` | `getByText(text).filter({visible:true})` | `toBeVisible()` |
| `browser_verify_list_visible(element, target, items[])` | Each item text present in the target | `toMatchAriaSnapshot` on `body` with `- list: - listitem: "…"` |
| `browser_verify_value(type, element, target, value)` | textbox/combobox/slider via `inputValue()`; checkbox/radio via `isChecked()` | `toHaveValue` / `toBeChecked` |

- There is **no live-verified tool for `toHaveURL`, `toHaveTitle`, `toHaveText`/`toContainText`, `toHaveCount`, enabled/disabled, focus, or network/API outcomes.** The docs example output nonetheless contains `toBeFocused()` and `not.toBeChecked()`. — [verify.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright-core/src/tools/backend/verify.ts); [docs example](https://playwright.dev/docs/test-agents)
- The Healer adds `browser_generate_locator` (testing capability), which returns the normalized locator string for a ref. — [snapshot.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright-core/src/tools/backend/snapshot.ts)

#### Orchestration prompts shipped with `--prompts`
- `playwright-test-coverage.prompt.md` chains three steps:
  1. Call the planner subagent with `<task-text>`, `<seed-file>` and `<plan-file>`.
  2. For each test case 1.1, 1.2 and so on, **one after another, not in parallel**, call the generator subagent with `<test-suite>`, `<test-name>`, `<test-file>`, `<seed-file>` and `<body>`.
  3. Call the healer to run all tests and fix failures one after another.

  The other prompt templates are one-liners. — [coverage prompt](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/agents/playwright-test-coverage.prompt.md); [plan prompt](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/agents/playwright-test-plan.prompt.md); [generate prompt](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/agents/playwright-test-generate.prompt.md)
- **Healer, for context:** it has `test_run`, `test_debug` and `test_list`, plus `edit`. `test_debug` reruns a single test with `pauseOnError`, `timeout: 0` and `actionTimeout: 5000`, then pauses on the error for live inspection. — [testTools.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/mcp/test/testTools.ts); [healer agent](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/agents/playwright-test-healer.agent.md)

### Inferences
- "Verified live" has a narrow meaning. Each logged action and assertion really executed once against the seed state in the generation session. But the final test file is free-form LLM output written from that log.
  - Nothing stops the LLM from dropping steps, reordering them, adding unverified assertions, or writing CSS locators by hand.
  - Nothing proves the file compiles or passes.
  - This is consistent with the docs' admission that generated tests may contain initial errors, and with the coverage prompt always ending with a Healer pass.
- **Locator quality depends on the app's markup, not the LLM.**
  - With test ids present (and `testIdAttribute` configured), refs normalize to `getByTestId`. With good ARIA they normalize to `getByRole`.
  - With poor accessibility they fall to text, CSS or `nth`.
  - The LLM never sees test ids or CSS in the aria snapshot. A third-party complaint that the Generator cannot produce test-id locators (see Q4) conflicts with the source, but it is explainable: the model cannot *reason* about test ids it cannot see.
- **Assertion depth is shallow by construction.** The only verified tools are visibility, value, checked and list. Business-rule assertions (totals, URLs, persisted state, server effects) are either missing or unverified.
- A Setup-mode product would need to add three things itself: (a) a post-write compile-and-run gate; (b) a check that the code matches the journal; and (c) richer verified assertion tools.

### Gaps
- No official specification of plan quality, coverage depth or exploration budget exists. The Planner's exploration is unbounded except by the host loop.
- I could not determine whether the server-side `planner_submit_plan` tool is used by any shipped loop. It appears only in the server list, not in any agent definition.

---

## Q2. Which AI loops are supported, which models are recommended, and can the agents run non-interactively in CI?

### Takeaway
- `init-agents --loop` accepts `claude`, `codex`, `copilot`, `opencode`, `vscode` and `vscode-legacy`. The docs deliberately show only `vscode`, `claude`, `codex` and `opencode`.
- The only model hard-coded is Anthropic Sonnet: `model: sonnet` in the Claude-format specs, and `Claude Sonnet 4.6` in Copilot agent files (since April 2026). Codex and OpenCode outputs set no model.
- There is no Playwright-side CI mode. The MCP server auto-switches to headless under `CI` or a display-less Linux, and the Copilot coding agent (GitHub Actions) is scaffolded. Maintainers say running in CI is the agent loop's responsibility. Parallel agents against one server are unsupported.

### Cited Findings
- **CLI choices:** `--loop` takes `claude`, `codex`, `copilot`, `opencode`, `vscode` or `vscode-legacy`. Other options are `-c/--config`, `--project` and `--prompts`. `vscode` and `copilot` share the `CopilotGenerator`. — [program.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/program.ts)
- **Docs vs CLI** (Oct 2026). Maintainer yury-s explained the guide deliberately shows only the recommended loops:
  - `copilot` is what the `vscode` example already generates.
  - `vscode-legacy` is a compatibility path for VS Code before v1.105.
  - The full option list is available via `--help`.

  The issue was closed as not planned. — [#43440](https://github.com/microsoft/playwright/issues/43440)
- **Per-loop output** ([generateAgents.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/agents/generateAgents.ts)):
  - **claude:** writes `.claude/agents/<name>.md` (subagents). `search` maps to `Glob, Grep, Read, LS`; `edit` maps to `Edit, MultiEdit, Write`; MCP tools map to `mcp__playwright-test__<tool>`. The original `model`/`color` are kept. It **overwrites `.mcp.json`** with a file containing only the `playwright-test` server. Optional prompts go to `.claude/prompts`.
  - **codex:** writes `.codex/agents/<snake_name>.toml` with `developer_instructions`, a per-agent `[mcp_servers.playwright-test]` block, and `enabled_tools` restricted to the agent's MCP tools. `sandbox_mode` is `workspace-write` only for agents that have `edit` (the Healer); the **Planner and Generator get `read-only`**. Names are snake-cased because Codex rejects hyphenated agent types.
  - **copilot / vscode:** writes `.github/agents/<name>.agent.md` with `model: 'Claude Sonnet 4.6'` and an embedded `mcp-servers` block (`tools: ['*']`), and appends to `.vscode/mcp.json`. It also writes `.github/workflows/copilot-setup-steps.yml` and prints a TODO to paste the MCP config into GitHub > Settings > Copilot > Coding agent. It deletes legacy emoji-named chatmode and agent files.
  - **opencode:** writes `.opencode/prompts/*.md` and **overwrites `opencode.json`**. Globally it disables `playwright*` tools, then enables them per subagent.
  - **vscode-legacy:** writes `.github/chatmodes/🎭 planner|generator|healer.chatmode.md` and appends to `.vscode/mcp.json`.
- **Model history.** The Copilot model string was "Claude Sonnet 4" in November 2025. It was bumped to Sonnet 4.6 by PR #40031 on 2026-04-03, which landed in v1.60. — [#38188 diff](https://github.com/microsoft/playwright/pull/38188); [#40031](https://github.com/microsoft/playwright/pull/40031)
- **No official model guidance.** The docs page names no models and no minimum capability. — [docs](https://playwright.dev/docs/test-agents)
- **Headless/CI behaviour:**
  - `TestContext.computedHeaded = !process.env.CI && !(linux && !DISPLAY)` unless `--headless` is passed.
  - The Copilot spec embeds the MCP server so it can run headless in Copilot CLI / the coding agent (Nov 2025).

  — [testContext.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/mcp/test/testContext.ts); [#38188](https://github.com/microsoft/playwright/pull/38188)
- **The shipped Copilot setup workflow has bugs** (my reading of the source):
  - It runs on `ubuntu-latest`, uses `npm ci` and `npx playwright install --with-deps`, and has a placeholder build step written `npx run build`, which looks like a typo for `npm run build`.
  - The generator checks for `.github/copilot-setup-steps.yml` but writes to `.github/workflows/copilot-setup-steps.yml`, so the existence guard looks ineffective.

  — [copilot-setup-steps.yml](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/agents/copilot-setup-steps.yml); [generateAgents.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/agents/generateAgents.ts)
- **Maintainers on CI** (playwright-mcp #1424, Mar–May 2026). Asked for an API to run the Healer tools in CI/CD, dgozman said this is really a feature request for an agentic loop such as Copilot CLI, and that once the agent runs it can reach Playwright MCP as it does locally. He considered Playwright changes unlikely to be needed. — [microsoft/playwright-mcp#1424](https://github.com/microsoft/playwright-mcp/issues/1424)
- **Maintainers on a programmatic SDK** (Jan 2026). A request for a programmatic API/SDK so backend services (Java/Python) could drive the agents was closed by pavelfeldman as not aligned with the team's vision. — [microsoft/playwright-mcp#1352](https://github.com/microsoft/playwright-mcp/issues/1352)
- **Environment and custom arguments** (Dec 2025). pavelfeldman said MCP uses the env passed by whatever launches it, so use the client's env setting or run the server in HTTP mode (`--port`) with any environment. — [#38375](https://github.com/microsoft/playwright/issues/38375)
- **Parallelism is not supported.** Several healer agents in parallel against one `playwright-test` server hang, and a maintainer called this not a supported scenario (closed not_planned, Feb 2026). The coverage prompt and the CLI skill both require sequential generation. In Sep 2026 the skill was edited to stop suggesting parallel scenario generation. — [#39235](https://github.com/microsoft/playwright/issues/39235); [coverage prompt](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/agents/playwright-test-coverage.prompt.md); [skill commit #42833](https://github.com/microsoft/playwright/pull/42833)
- **Non-interactive behaviour is not guaranteed.** The Healer prompt says it is not interactive, but a July 2026 report says it still asks questions. A maintainer suggested configuring agent permissions or trying the 1.62 skills (closed not_planned). — [#41954](https://github.com/microsoft/playwright/issues/41954)
- **Language/runner scope.** The agents are TypeScript/JavaScript only, because they depend on deep integration with Playwright Test (Skn0tt, Oct 2025).
  - Pytest support was described as a bigger lift. The TS/JS question #37746 was closed in Apr 2026 for limited engagement.
  - Java was closed not_planned in Jan 2026; Skn0tt said JUnit integration is highly improbable.
  - C# remains open.

  — [#37746](https://github.com/microsoft/playwright/issues/37746); [#38759](https://github.com/microsoft/playwright/issues/38759); [#40560](https://github.com/microsoft/playwright/issues/40560)
- **IDE support.** Cursor has no loop. Maintainers called it a question for Cursor (Dec 2025). In July 2026 they said to wait for upvotes, noting that hand-converting an existing output is straightforward. Using the `playwright-test` MCP without the agent definitions (for example from Cursor chat) is unsupported. — [#37739](https://github.com/microsoft/playwright/issues/37739); [#41563](https://github.com/microsoft/playwright/issues/41563); [#38109](https://github.com/microsoft/playwright/issues/38109)

### Inferences
- **Headless CI for a `claude -p`-style run looks feasible but is undocumented.** It needs:
  - a Claude Code non-interactive run with `--allowedTools` or permissions covering `mcp__playwright-test__*`;
  - `CI=1` (or `--headless`) so the browser is headless;
  - strictly sequential subagent calls.

  Nothing in Playwright prevents it. Nothing official tests it either.
- For Codex, the Planner and Generator write files through MCP tools that run in the MCP server process. They work under a `read-only` sandbox, so file writes escape Codex's sandbox by design.
- Overwriting `.mcp.json` (claude) and `opencode.json` (opencode) on every `init-agents` run would wipe a product's own MCP servers or settings. A product must re-apply its config after each regeneration.

### Gaps
- I found no official statement, test or issue on running the agents with `claude -p` or `codex exec` headlessly in CI. No official CI recipe exists beyond the Copilot setup-steps file.
- There is no official guidance on minimum model capability. I found no evidence that non-Anthropic models were tested; the Codex and OpenCode outputs simply set no model.

---

## Q3. What changed for the agents and the MCP server between 1.56 (Oct 2025) and current (1.64, Oct 2026)?

### Takeaway
After 1.56, the release notes never mention the Planner, Generator or Healer again. The agent changes are visible only in commits.
- **Agent definitions:** the prompts barely changed. The real changes were renames, tool swaps, the Planner losing raw file writes, new loops (Codex), a model bump to Sonnet 4.6, and Windows/YAML fixes.
- **Underlying stack:** this moved a lot. The MCP moved into core, the AI snapshot mode was merged into `ariaSnapshot`, and `Locator.normalize` (1.59) and `getByRef` (1.64) arrived. `--debug=cli` (1.59) and the bundled `playwright-cli` plus skills (1.62) appeared, which the team now positions as the token-efficient path for coding agents.
- An experimental in-test `page.agent()`/`perform` API was built in Dec 2025–Jan 2026 and removed in March 2026.

### Cited Findings
- **Release notes:** a grep of the JS release notes finds Test Agents content only in the 1.56 section, which lists `--loop=vscode|claude|opencode`. Later agent-adjacent notes:
  - **1.59:** `--debug=cli` (pitched at agentic test fixing), `npx playwright trace`, agentic video receipts, `Browser.bind` and `Locator.normalize`.
  - **1.62:** bundles the MCP server and `playwright-cli` (`npx playwright mcp`, `npx playwright cli`).
  - **1.64:** `Page.getByRef` and WebMCP.

  — [release-notes-js.md](https://github.com/microsoft/playwright/blob/main/docs/src/release-notes-js.md); [playwright.dev release notes](https://playwright.dev/docs/release-notes)
- **Planner and Generator definitions, v1.56.0 vs main** ([v1.56 planner.md](https://github.com/microsoft/playwright/blob/v1.56.0/packages/playwright/src/agents/planner.md); [v1.56 generator.md](https://github.com/microsoft/playwright/blob/v1.56.0/packages/playwright/src/agents/generator.md); current files above):
  - Names changed from `planner`/`generator` to `playwright-test-planner`/`playwright-test-generator`.
  - The `ls/grep/read/write` tools became `search`.
  - The Planner gained `browser_network_request`, `browser_run_code_unsafe` and `planner_save_plan`, and **lost free-form file writing**. Its Markdown example plan and `<example>` blocks were removed.
  - The Generator tool list is otherwise identical to 1.56, so the verify tools and journal existed at launch. Its user-story examples were replaced by a structured `<test-suite>/<test-name>/<test-file>/<seed-file>/<body>` template.
  - The Generator's example code contained a TypeScript syntax error (`async { page } =>`) from 1.56 until it was fixed on 2026-09-17, in time for 1.64. — [#42743](https://github.com/microsoft/playwright/issues/42743); [#42744](https://github.com/microsoft/playwright/pull/42744)
- **Agent and test-MCP commit timeline**, mapped to release windows (59 commits touch `packages/playwright/src/agents`) ([agents commits](https://github.com/microsoft/playwright/commits/main/packages/playwright/src/agents); [mcp/test commits](https://github.com/microsoft/playwright/commits/main/packages/playwright/src/mcp/test)):
  - **Oct 2025 (1.56.x):**
    - "rename agents to test agents" (#37759);
    - tool names rendered in definitions (#37848);
    - coverage prompt generated by `init-agents` (#37876);
    - workspaceFolder removed from the VS Code MCP config (#37891), to fix a cwd bug.
  - **1.57 window (to 2025-11-25):**
    - loop-specific prompts (#37911);
    - `.github/agents` folder (#37957) and new chatmodes location (#37973);
    - Copilot setup boilerplate (#38037);
    - fully qualified agent names (#38056);
    - **global setup runs in test tools** (#38040);
    - **structured plans: `planner_save_plan`/`planner_submit_plan` replace writing** (#38123, #38186);
    - headless in Copilot CLI (#38188);
    - the "mdb" pause mechanism replaced by IPC into the test worker (#38170);
    - "do not render page state when snapshot has not changed" (#38015, token saving);
    - LLM eval tests introduced (#38318).
  - **1.58 window (to 2026-01-23):**
    - experimental "perform" / `page.agent({...})` work (#38458, #38462, #38503, #38640, #38735), with docs `class-pageagent.md`;
    - "allow generating expectation after each step" (#38663);
    - Copilot description YAML-formatting fix (#38808), which fixed the malformed-YAML reports. — [#38806](https://github.com/microsoft/playwright/issues/38806); [#39147](https://github.com/microsoft/playwright/issues/39147)
  - **1.59 window (to 2026-04-01):**
    - Windows `cmd /c npx` in Claude/Codex MCP config (#39221);
    - MCP moved to core (#39440) and tools extracted to `src/tools` (#39632);
    - `--debug=cli` (#39717);
    - `snapshotForAI()` merged into `ariaSnapshot({mode})` (#39755, #39759) and incremental aria snapshots removed (#39777);
    - **non-ref selectors accepted as targets** (#39581);
    - **"rip perform"** (#39626, 2026-03-11): the `page.agent`/`perform` API and its docs were removed.
    - Fixes labelled v1.59: new-tab generation (#38117), a seed-not-found error (#38193), and `browser.newContext()` with test MCP (#39241).
  - **1.60 window (to 2026-05-11):**
    - Sonnet 4.6 in agents (#40031);
    - network tools split into `browser_network_requests` + `browser_network_request` (#40447);
    - `browser_run_code` renamed **`browser_run_code_unsafe`** (#40496);
    - `test_debug` supports manually created contexts (#40635), closing #38332 (labelled v1.60);
    - abort signal stops test execution (#40582).
  - **1.61 window:** **Codex loop** (#40817, 2026-05-15).
  - **1.62:** skills moved under playwright-core plus `init-skills` (#41887). The AI aria snapshot was "distilled" to cut tokens (MCP v0.0.78). That release also brought a **regression where the AI snapshot drops a button's accessible name** (last good 1.61.0, first bad 1.62.0), which feeds wrong locators to the agents (closed 2026-10-13). — [#43315](https://github.com/microsoft/playwright/issues/43315); [#41985](https://github.com/microsoft/playwright/issues/41985); [playwright-mcp releases](https://github.com/microsoft/playwright-mcp/releases)
  - **Sep–Oct 2026 (1.63–1.64):**
    - multiple contexts with `--debug=cli` (#42503);
    - Generator example fix (#42744);
    - `Frame.resolveSelector` returns language-specific `locatorCode`, and docs explain turning a `getByRef()` locator into resilient code via `normalize()` (#43175). This closed a request for official ref-to-stable-locator mapping. — [#43176](https://github.com/microsoft/playwright/issues/43176); [PR #43175](https://github.com/microsoft/playwright/pull/43175)
    - `onTestPaused` removed from reporters (#43570, 2026-10-22).
- **Experimental in-test agent API.** The `page.agent()`/"perform" API (with `--run-agents <missing|all|none>` and a `*-cache.json` per spec) was developed in Dec 2025–Jan 2026, then removed on 2026-03-11 by #39626, a PR with no description. Its docs file `class-pageagent.md` no longer exists on `main`. However, `program.ts` still defines `--run-agents` with the help text about generating code for `page.perform`, and docs issue #42889 (Sep 2026) lists it as an undocumented option. — [class-pageagent.md history](https://github.com/microsoft/playwright/commits/main/docs/src/api/class-pageagent.md); [#39626](https://github.com/microsoft/playwright/pull/39626); [program.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/program.ts); [#42889](https://github.com/microsoft/playwright/issues/42889)
- **Evals were removed.** `tests/mcp/browser.eval.ts`, an LLM eval of the agent tools added in Nov 2025 (#38318), is not on `main` today. The remaining `tests/mcp/planner.spec.ts` and `generator.spec.ts` are deterministic tool tests, not quality evals. — [eval file history](https://github.com/microsoft/playwright/commits/main/tests/mcp/browser.eval.ts); [tests/mcp](https://github.com/microsoft/playwright/tree/main/tests/mcp)
- **CLI and skills as the parallel track** (1.62+). The docs say `playwright-cli` is best for coding agents that favour token-efficient, skill-based workflows, because it avoids loading large tool schemas and verbose accessibility trees. MCP is positioned for specialized loops with persistent state. — [getting-started-cli](https://playwright.dev/docs/getting-started-cli)
  - The bundled skill ships its own plan→generate→heal workflow (`references/test-generation.md`). It uses `npx playwright test <seed> --debug=cli` plus `playwright-cli attach`. Assertions are added manually from a recommended list (`toBeVisible`, `toHaveText`, `toHaveValue`/`toBeEmpty`, `toBeChecked`, `toMatchAriaSnapshot`). When the app may have regressed, it tells the agent to stop and ask the user rather than `fixme`. — [test-generation.md](https://github.com/microsoft/playwright/blob/main/packages/playwright-core/src/tools/skills/playwright-cli/references/test-generation.md)
  - A maintainer said in May 2026 that the Healer Agent and Playwright CLI are separate products and that the messaging needs work. — [#40969](https://github.com/microsoft/playwright/issues/40969)
- **MCP server (`@playwright/mcp`) changes relevant to agents**, v0.0.41 → v0.0.83 ([releases](https://github.com/microsoft/playwright-mcp/releases)):
  - storage-state and auth-state tools (0.0.63);
  - incognito by default (0.0.64);
  - `browser_find` for cheap snapshot search and distilled snapshots (0.0.78);
  - `--codegen` in python/java/csharp (0.0.79);
  - `browser_start_recording`/`stop_recording` to turn user demonstrations into Playwright code (0.0.80, opt-in `--caps=devtools`);
  - WebMCP tools (0.0.81);
  - `--output-max-size` (0.0.76);
  - secrets redacted in console artifacts (0.0.77).

  The test-agents server (`run-test-mcp-server`) shares the core browser tools but configures only `capabilities: ['testing']` (no secrets or output dir). — [browserBackend.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/mcp/test/browserBackend.ts)

### Inferences
- **The agent interface churned in breaking ways** while the docs page stayed almost unchanged: agent names, file locations, tool names (`browser_run_code_unsafe`, the network split) and the Planner's output mechanism all changed. This is why the docs insist on regenerating definitions after each upgrade.
- **Most quality-relevant improvements happened below the agents**: aria snapshot fidelity, `normalize`/`getByRef`, CLI debugging. Some regressed (#43315).
- **Signals that the CLI/skills route is the team's growth path for coding-agent test authoring**: the abandoned `page.agent` API, the removed evals, the team's effort on `playwright-cli` and skills, and the maintainer answer to the POM request (Q5). The MCP-based Test Agents are maintained rather than evolved.

### Gaps
- No changelog entry explains why `perform`/`page.agent` was removed or the evals were dropped. #39626 has no description.
- I could not map each commit precisely to a release tag, because of cherry-picks. The windows above are by commit date.

---

## Q4. What do GitHub issues report (bugs, failure modes, quality, auth, data, long flows, tokens, cost, Windows/CI)? Counts, categories and maintainer responses

### Takeaway
I reviewed about 50 agent-specific issues filed since Oct 2025 (41 in microsoft/playwright, 9 in microsoft/playwright-mcp), found by keyword search and read with their maintainer comments. Almost all are closed.
- **About 44% are setup/integration failures:** MCP cwd, VS Code version, Node bug, Windows, malformed YAML, files not written.
- **About 30% are architectural limits the team declined or deferred:** only the stock `page` fixture, no POM reuse, MCP required, TS/JS only, no SDK, no parallel.
- **About 18% are generation-quality problems:** snapshot fidelity, new tabs, off-screen elements, overlay/portal widgets, context bloat, wrong locators.
- **About 8% are Healer/CI behaviour.**

Very few issues report wrong tests from a correct setup. Maintainers tend to attribute quality problems to the model, context or loop, not the tools.

### Cited Findings

#### Category A: Setup, environment and integration (22 issues)
- **Seed fails with a `test.describe()` error.** This was caused by the MCP server starting in the wrong folder or by multiple Playwright installs through `npx`.
  - The main thread #37749 has 41 comments; #37774 was a duplicate.
  - Fixes: update to VS Code ≥1.105 and Playwright 1.56.1. A Windows-specific cause was VS Code's `cwd: ${workspaceFolder}` handling ([vscode#271812](https://github.com/microsoft/vscode/issues/271812)); maintainers reproduced it on Windows and changed the config (#37891).
  - Monorepos or non-root Playwright projects need `cwd` and `-c <config>` set on the MCP server (#37818, #38109).

  — [#37749](https://github.com/microsoft/playwright/issues/37749); [#37774](https://github.com/microsoft/playwright/issues/37774); [playwright-mcp#1141](https://github.com/microsoft/playwright-mcp/issues/1141); [#37818](https://github.com/microsoft/playwright/issues/37818); [#38109](https://github.com/microsoft/playwright/issues/38109)
- **Tools not detected.** VS Code tool namespacing changed between Stable and Insiders, so the agents could not see the MCP tools. — [#37744](https://github.com/microsoft/playwright/issues/37744)
- **`init-agents` crashes** on Node 20.11/20.9 (a Node fs bug with emoji filenames, also on Windows). Maintainers said to upgrade Node (#37792, #37869). An ENOENT report was closed for inactivity (#38005). — [#37792](https://github.com/microsoft/playwright/issues/37792); [#37869](https://github.com/microsoft/playwright/issues/37869); [#38005](https://github.com/microsoft/playwright/issues/38005)
- **Invalid YAML** in generated Copilot agent files. Fixed in 1.58.1 by #38808. — [#38806](https://github.com/microsoft/playwright/issues/38806); [#39147](https://github.com/microsoft/playwright/issues/39147)
- **Generator does not create files.** Maintainers attributed this to the LLM not calling `generator_write_test`, or the MCP server not running, or the agent not being used as intended. — [#38068](https://github.com/microsoft/playwright/issues/38068) (closed for inactivity); [#38088](https://github.com/microsoft/playwright/issues/38088); [#37818](https://github.com/microsoft/playwright/issues/37818)
- **"seed test not found."** Maintainer Skn0tt judged that the agent had generated the wrong tool-call input (a seed path that did not exist) and promised better error messages; fixed in v1.59. — [#38193](https://github.com/microsoft/playwright/issues/38193)
- **Other setup issues:**
  - Healer prompt referenced an old tool name. — [#37789](https://github.com/microsoft/playwright/issues/37789)
  - UI-mode refresh made the server hang; the maintainer could not reproduce. — [#39645](https://github.com/microsoft/playwright/issues/39645)
  - `planner_save_plan` was not seen by a Claude Agent SDK PreToolUse hook (closed, no comment). — [#42332](https://github.com/microsoft/playwright/issues/42332)
  - Artifacts land in `.playwright-mcp/` at the workspace root; maintainers called tests and browser driving separate worlds (closed). — [#42384](https://github.com/microsoft/playwright/issues/42384)
  - Generator example had invalid TypeScript. — [#42743](https://github.com/microsoft/playwright/issues/42743)
  - `init-agents` options undocumented. — [#43440](https://github.com/microsoft/playwright/issues/43440)
  - Cursor unsupported. — [#37739](https://github.com/microsoft/playwright/issues/37739); [#41563](https://github.com/microsoft/playwright/issues/41563)
  - Continue/Cline errors. — [playwright-mcp#1135](https://github.com/microsoft/playwright-mcp/issues/1135)
- **Windows specifics:**
  - The `npx` launch needed `cmd /c` for Claude Code (#39221, Feb 2026). — [#39221](https://github.com/microsoft/playwright/pull/39221)
  - `playwright-cli attach` hangs on Windows under process managers and CI, which matters for the skills route. — [#41530](https://github.com/microsoft/playwright/issues/41530)
  - The MCP stdio server force-killed its browser on Windows on stdin EOF. — [#43098](https://github.com/microsoft/playwright/issues/43098)

#### Category B: Architectural limits, declined or deferred (15 issues)
- **Custom fixtures.** pavelfeldman confirmed that the agentic workflow supports only the stock `page` fixture (Nov 2025). He recommended decorating the default `page` rather than replacing it, and warned there is a limit to what can be done with an externally provided page.
  - #38332 (`test_debug` not pausing with a custom page fixture) was closed in v1.60 via #40635.
  - In Feb 2026 Skn0tt described test-mcp as tightly integrated with the default `page` fixture: an agent cannot reach a context the test creates with `browser.newContext()` (#39241, error message improved in v1.59).

  — [#38332](https://github.com/microsoft/playwright/issues/38332); [#39241](https://github.com/microsoft/playwright/issues/39241); [#40635](https://github.com/microsoft/playwright/pull/40635)
- **Reusing existing Page Object Models.** #37735 was opened at Debbie O'Brien's suggestion.
  - In Oct 2025 Skn0tt said the team was looking at fine-tuning or training its agents system, and asked whether POMs are mostly locators or interactions.
  - In May 2026 pavelfeldman closed it as not planned, saying agents are getting smart enough to generate POMs themselves from skills.
  - Related requests were also closed: custom fixtures or extensible tools in MCP (#37881, folded into #37735); running existing POM methods literally and using AI only for new steps (playwright-mcp#1158, closed for lack of traction, Feb 2026).

  — [#37735](https://github.com/microsoft/playwright/issues/37735); [#37881](https://github.com/microsoft/playwright/issues/37881); [playwright-mcp#1158](https://github.com/microsoft/playwright-mcp/issues/1158); [playwright-mcp#1146](https://github.com/microsoft/playwright-mcp/issues/1146)
- **No MCP-free mode** (Jan 2026).
  - dgozman: the agents need tools to control the browser, so there is no way to work without them.
  - pavelfeldman: agents and tools cannot be separated, because the agent spec contains the exact tool names and instructions of the matching MCP server.

  — [#38703](https://github.com/microsoft/playwright/issues/38703)
- **Other declined or deferred requests:**
  - npm-script execution (declined; use env). — [#38375](https://github.com/microsoft/playwright/issues/38375)
  - Language ports: TS/JS only, Java declined, Python closed, C# open. — [#37746](https://github.com/microsoft/playwright/issues/37746); [#38610](https://github.com/microsoft/playwright/issues/38610); [#38759](https://github.com/microsoft/playwright/issues/38759); [#40560](https://github.com/microsoft/playwright/issues/40560)
  - Programmatic SDK declined. — [playwright-mcp#1352](https://github.com/microsoft/playwright-mcp/issues/1352)
  - A migration tool was declared unnecessary: agents can be added to any existing project. — [#37737](https://github.com/microsoft/playwright/issues/37737)

#### Category C: Generation quality and page perception (9 issues)
- **New tabs** (Nov 2025). The Generator handled scenarios that open a new tab badly in two ways:
  - The tab tool sometimes failed, so the AI used `page.goto()` to the new URL.
  - `generator_read_log` contained no tab-switching code, so the test kept acting on the original page.

  dgozman closed it in Mar 2026 as fixed, particularly in `playwright-cli`. Note that the current Generator definition still has **no `browser_tabs` tool**. — [#38117](https://github.com/microsoft/playwright/issues/38117); [generator agent](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/agents/playwright-test-generator.agent.md)
- **Off-screen elements** (open, P3, Mar–Apr 2026). The aria snapshot includes off-screen elements, and the reporter says agents generate test cases for unreachable UI.
  - Skn0tt said including them is by design, so the agent can understand the whole page without scrolling.
  - The team found the right behaviour unclear, given Playwright's quirky visibility handling around `<dialog>` and `inert`.
  - He also argued that if an agent hallucinates a click on a hidden menu, the test fails on execution and the agent then fixes it.

  — [#39955](https://github.com/microsoft/playwright/issues/39955)
- **Overlay/portal dropdowns** (Ant Design, Angular CDK) reported missing from snapshots. The maintainer asked for a reproducible case and closed it. — [playwright-mcp#1177](https://github.com/microsoft/playwright-mcp/issues/1177)
- **Snapshot fidelity bugs that corrupt generated locators:**
  - A button's name is dropped when its text sits inside spans with an `aria-hidden` SVG; fixed in 1.62. — [#41985](https://github.com/microsoft/playwright/issues/41985)
  - A regression from 1.62 drops button names with icon wrappers; fixed Oct 2026. — [#43315](https://github.com/microsoft/playwright/issues/43315)
  - The AI snapshot omits iframe content when the `<iframe>` has fallback text; fixed Oct 2026. — [#43628](https://github.com/microsoft/playwright/issues/43628)
- **Locator quality.** A QA engineer reported bad AI-produced locators, such as an odd `getByText` with concatenated menu text. pavelfeldman saw no evidence that extra attributes would produce better locators, suspected the LLM was confused by context issues, and asked for a reproduction. — [playwright-mcp#1094](https://github.com/microsoft/playwright-mcp/issues/1094)
- **Token and context limits** (Nov 2025). A user measured snapshots of **50 KB–540 KB** on complex pages, causing context-overflow errors (HTTP 413) after 2–3 page visits.
  - pavelfeldman agreed the problem is real and said the team would look at Playwright-specific loop implementations.
  - He argued that pruning or summarizing history is the loop's job, and that token caps make snapshots incomplete.
  - Later mitigations: unchanged snapshots are not re-rendered (#38015), snapshots are distilled (0.0.78), `browser_find`, `--output-max-size`, and the CLI route.

  — [playwright-mcp#1233](https://github.com/microsoft/playwright-mcp/issues/1233); [#38015](https://github.com/microsoft/playwright/pull/38015); [MCP releases](https://github.com/microsoft/playwright-mcp/releases)
- **Navigation to guessed domains** (Oct 2026). When a user names an unknown site, agents navigate to guessed domains. yury-s closed it as model/host behaviour: the server never sees the user prompt. — [playwright-mcp#1783](https://github.com/microsoft/playwright-mcp/issues/1783)

#### Category D: Healer, non-interactive and CI (4 issues)
- Parallel healers hang. — [#39235](https://github.com/microsoft/playwright/issues/39235)
- The Healer asks questions despite its non-interactive instruction. — [#41954](https://github.com/microsoft/playwright/issues/41954)
- Agents vs CLI messaging is confusing. — [#40969](https://github.com/microsoft/playwright/issues/40969)
- CI/CD API: the maintainers' answer was that this is the agentic loop's job. — [playwright-mcp#1424](https://github.com/microsoft/playwright-mcp/issues/1424)

#### Auth, test data, destructive actions and cost (official evidence is thin)
- **Login handling.** The official approach is the seed test and fixtures: global setup, project dependencies and storage state run before the agent takes over. — [docs](https://playwright.dev/docs/test-agents); [testContext.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/mcp/test/testContext.ts) (`runGlobalSetup`), [#38040](https://github.com/microsoft/playwright/pull/38040)
  - The skill's seed guidance explicitly says any required login goes in the seed. — [test-generation.md](https://github.com/microsoft/playwright/blob/main/packages/playwright-core/src/tools/skills/playwright-cli/references/test-generation.md)
  - SSO/SAML flows have their own capture problems (screenshots via CDP fail during SAML login). — [#38103](https://github.com/microsoft/playwright/issues/38103)
- **Secrets are not supported in the test MCP server.** Core codegen can substitute `process.env[...]` for configured `secrets`. The test-agents server builds its context config with only `capabilities: ['testing']`. — [codegen.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright-core/src/tools/backend/codegen.ts); [response.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright-core/src/tools/backend/response.ts); [browserBackend.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/mcp/test/browserBackend.ts)
- **Destructive actions.** A request for server-side policy enforcement on destructive tools was rejected (Apr 2026) as contradicting the MCP security model. The Planner prompt tells the agent to explore all interactive elements and forms thoroughly, and gives it `browser_run_code_unsafe` and `browser_evaluate`. — [playwright-mcp#1541](https://github.com/microsoft/playwright-mcp/issues/1541); [planner agent](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/agents/playwright-test-planner.agent.md)
- **Server-side tool filtering** (`--include-tools`/`--exclude-tools`) was requested, with measurements (25 tools, 19.6 KB `tools/list`). pavelfeldman first questioned where the cost actually falls and then closed it (Sep 2026). I did not verify whether the flags shipped. — [playwright-mcp#1772](https://github.com/microsoft/playwright-mcp/issues/1772)
- **Cost and time:** no official figures exist. The only quantified practitioner account I found is not official: Artem Bondar, May 2026, Playwright 1.56, Claude Sonnet 4.5.
  - **Planner:** 14 min 18 s for a 1,500-line plan. It included steps for fields it never visited and missed a core business rule (duplicate titles not allowed).
  - **Generator:** 15 min 40 s for two tests; **both failed on first run**. Assertions were weak, for example `toMatchSnapshot('empty')`.
  - **Healer:** about 10 min to make both pass, for example by adding `Date.now()` for unique data.
  - **Verdict:** Codegen beat the Generator; the Healer was the most useful of the three.

  — [Bondar Academy review (third-party)](https://bondaracademy.com/blog/playwright-ai-agents-review)
- **Course write-up** (third-party, revised Apr 2026). Observed:
  - Planner paraphrasing UI copy and naming wrong routes.
  - Generator emitting CSS locators and `waitForTimeout`, and passing `toBeVisible()` on an error toast.
  - Healer weakening assertions or adding sleeps.
  - Run-to-run variance.

  — [Steve Kinney course (third-party)](https://stevekinney.com/courses/self-testing-ai-agents/generate-and-heal-with-playwright-agents-solution)

### Inferences
- **Observed failures are mostly about the integration envelope**, not test logic: cwd, fixtures, tabs, snapshot fidelity, context size, parallelism. A product controlling the loop, MCP config and seed can remove most Category A failures. Category B limits (stock `page` only, no POM, no SDK, TS-only) are structural and would need to be engineered around.
- **The two quality signals I found** are the third-party timings and the docs' own caveat. Together they suggest the Generator alone does not produce green tests on the first pass, and that the Healer is part of the generation pipeline, not just maintenance.
- **Credentials leak into code.** With no secrets support in the test server, any password the Generator types during a session is emitted literally into the journal code. A Setup product must keep credentials in the seed/storageState, or post-process the generated code.
- **Destructive actions need the product's own guardrails.** Upstream refuses server-side policy, and the Planner is told to explore everything. A product needs its own guards: a tool proxy, a prompt deny-list, network routing, or a sandbox tenant.

### Gaps
- The issue counts come from keyword searches (agents, planner, generator, healer, seed, init-agents, playwright-test MCP). They are representative, not exhaustive. Issues filed under generic titles may be missed.
- I did not check GitHub Discussions; microsoft/playwright mainly uses issues.
- No official issue or data on hallucinated plan steps beyond #39955 and the third-party reports. Nothing official on long-flow success rates or token cost per scenario.

---

## Q5. What do the maintainers say the agents are and are not for?

### Takeaway
Officially, the agents are opinionated prompt plus tool bundles (agent definitions) to run inside the user's own coding agent (Copilot, Claude Code, Codex, OpenCode), deeply tied to Playwright Test and the stock `page` fixture. They are explicitly **not** a programmatic SDK, not MCP-free, not multi-language, not parallel, and not a runtime self-healer.
- On quality, the team said in Oct 2025 that the Planner works surprisingly well in its own testing, but published no metrics.
- The team pushes harder problems (POM reuse, context size, CI) onto smarter models, skills, or the host loop.
- By 2026 the team positions `playwright-cli` plus skills as the token-efficient route for coding agents, and the Healer and CLI as separate products.

### Cited Findings
- The docs present the agents as a guided path to product test coverage using whichever AI tool the user prefers. They should be regenerated with each Playwright update, and VS Code ≥1.105 is required. — [docs](https://playwright.dev/docs/test-agents)
- The 1.56 release note describes three custom agent definitions that guide LLMs through building a Playwright test. — [release notes](https://github.com/microsoft/playwright/blob/main/docs/src/release-notes-js.md)
- **Official videos** (titles confirmed; content could not be retrieved):
  - "Playwright v1.56: From MCP to Playwright Agents" (`_AifxZGxwuk`), embedded on the docs page.
  - "Playwright Testing Agents: under the hood" (`HLegcP8qxVY`), to which pavelfeldman pointed users for correct use. — [YouTube _AifxZGxwuk](https://www.youtube.com/watch?v=_AifxZGxwuk); [YouTube HLegcP8qxVY](https://www.youtube.com/watch?v=HLegcP8qxVY); [#38088](https://github.com/microsoft/playwright/issues/38088)
- **Debbie O'Brien's walkthrough** (Playwright team; dev.to/playwright). It describes the planner producing a reviewable plan in `specs/`, the generator creating one file per scenario, and the healer debugging with console, network and snapshots and skipping tests it believes are broken. It recommends generating one plan section at a time and reviewing plans, and gives no limitations or metrics. The fetched page shows a 2024 date despite referencing 1.56, which looks like a date error. — [debbie.codes](https://debbie.codes/blog/playwright-agents-planner-generator-and-healer-in-action); [dev.to/playwright](https://dev.to/playwright/playwright-agents-planner-generator-and-healer-in-action-5ajh)
- **On quality** (Oct 2025), Skn0tt said the Planner works well in the team's own testing, and asked users to share failing prompts and loops to improve it. — [#37749](https://github.com/microsoft/playwright/issues/37749)
- **On POMs and the future** (May 2026): agents are getting smart enough to generate POMs themselves from skills (issue closed not planned). — [#37735](https://github.com/microsoft/playwright/issues/37735)
- **On scope:**
  - The agents work only through Playwright Test integration. — [#37746](https://github.com/microsoft/playwright/issues/37746)
  - Tools and agents are inseparable. — [#38703](https://github.com/microsoft/playwright/issues/38703)
  - The internal MCP is not meant to be used without the agent definitions. — [#38109](https://github.com/microsoft/playwright/issues/38109)
  - A programmatic SDK is outside the vision. — [playwright-mcp#1352](https://github.com/microsoft/playwright-mcp/issues/1352)
  - CI is the loop's job. — [playwright-mcp#1424](https://github.com/microsoft/playwright-mcp/issues/1424)
  - URL choice and hallucinated navigation are model/host behaviour. — [playwright-mcp#1783](https://github.com/microsoft/playwright-mcp/issues/1783)
- **On runtime healing:** maintainers point users to the agents for maintenance-time repair, not runtime self-healing (verified in the earlier note). — [#37308](https://github.com/microsoft/playwright/issues/37308)
- **On positioning:**
  - A maintainer described the Healer Agent and the CLI as separate products and said messaging should improve (May 2026). — [#40969](https://github.com/microsoft/playwright/issues/40969)
  - CLI is for coding agents; MCP is for specialized long-running loops. — [getting-started-cli](https://playwright.dev/docs/getting-started-cli)

### Inferences
- The maintainers frame the agents as a thin, model-dependent reference workflow. They deflect many quality and scale problems to the model or loop. This leaves room, and need, for a product layer: orchestration, guardrails, evaluation, POM and fixture awareness, and CI.
- Since early 2026 the team's attention has visibly gone to `playwright-cli`, skills, `--debug=cli` and the aria-ref APIs. The Planner/Generator prompts are nearly frozen. A product built on the MCP agents should plan for a possible pivot to the CLI/skills workflow.

### Gaps
- The talk and video contents could not be retrieved (YouTube pages returned only titles). I found no Playwright-team blog post with measured Planner/Generator accuracy.

---

## Q6. How customizable are the agents for a product built on top? License and stability

### Takeaway
- **Agent definitions are plain Markdown with YAML front matter** (name, description, model, color, tools), rendered per loop into Markdown or TOML. They are Apache-2.0 and fully editable. You can narrow tools, add rules (locator priority, deny-lists, assertion requirements) and add your own MCP servers' tools to the front matter.
- **Edits are overwritten.** `init-agents` overwrites the generated files on every run, and the docs say to regenerate after every Playwright upgrade.
- **The `playwright-test` MCP server is not a plugin surface.** It is a hidden CLI command with a fixed tool set, no extension API, and only the stock `page` fixture supported. Its tool names have changed between releases.
- **Stability:** the feature is not labelled experimental, but the interfaces are not versioned or stable. An adjacent agent API (`page.agent`) was shipped to `main` and then removed.

### Cited Findings
- **Format:**
  - The source agents are `*.agent.md` files with YAML front matter: `name`, `description`, `model`, `color`, `tools`.
  - The body becomes the instructions, and `<example>` blocks are extracted.
  - `name` and `description` are required by the parser.

  — [agentParser.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/agents/agentParser.ts); [agents dir](https://github.com/microsoft/playwright/tree/main/packages/playwright/src/agents)
- **Tool restriction works at the host level.** Each loop maps the generic `tools` list to host tool names: Claude `mcp__playwright-test__*`, Codex `enabled_tools`, OpenCode per-agent `tools` booleans with a global `playwright*: false`, and VS Code `playwright-test/*`. Editing the generated file therefore restricts or extends what the subagent can call. — [generateAgents.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/agents/generateAgents.ts)
- **Regeneration overwrites.** `writeFile` unconditionally overwrites agent files. For Claude it rewrites `.mcp.json` containing only `playwright-test`; for OpenCode it rewrites `opencode.json`. VS Code merges into `.vscode/mcp.json`. The docs tell users to regenerate definitions after every Playwright update so they pick up new tools and instructions. — [generateAgents.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/agents/generateAgents.ts); [docs](https://playwright.dev/docs/test-agents)
- **Tight coupling.** pavelfeldman: "Agent spec has exact tool names and instructions from the exact matching mcp server." (Jan 2026; the only maintainer direct quote in these notes.) — [#38703](https://github.com/microsoft/playwright/issues/38703)
- **Tool names and schemas have changed:**
  - `browser_run_code` → `browser_run_code_unsafe` (Apr 2026).
  - `browser_network_requests` split, adding `browser_network_request` (Apr 2026).
  - `browser_run_code` argument changed to a function (Dec 2025).
  - Planner writing moved to `planner_save_plan` (Nov 2025).
  - Agent names prefixed `playwright-test-` (Oct 2025).
  - VS Code files moved from `.github/chatmodes` to `.github/agents`.

  — [#40496](https://github.com/microsoft/playwright/pull/40496); [#40447](https://github.com/microsoft/playwright/pull/40447); [#38517](https://github.com/microsoft/playwright/pull/38517); [#38123](https://github.com/microsoft/playwright/pull/38123); [#38056](https://github.com/microsoft/playwright/pull/38056); [#37957](https://github.com/microsoft/playwright/pull/37957)
- **Hidden server command.** `run-test-mcp-server` is registered `{ hidden: true }` and carries a TODO to add the remaining options from `mcp.startHttpServer`. — [program.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/program.ts)
- **No server-side extensibility:**
  - Requests to inject custom fixtures or tools into MCP were closed or folded. — [#37881](https://github.com/microsoft/playwright/issues/37881); [playwright-mcp#1146](https://github.com/microsoft/playwright-mcp/issues/1146)
  - yury-s asked why it should not live in a separate MCP or tool, which implies the supported pattern is a separate MCP server. — [#37881](https://github.com/microsoft/playwright/issues/37881)
  - Only the stock `page` fixture is supported. — [#38332](https://github.com/microsoft/playwright/issues/38332); [#39241](https://github.com/microsoft/playwright/issues/39241)
- **Configurable test-id attribute.** The locator generator honours the configured test-id attribute (`testIdAttribute`), so a product can steer locator priority through the app's markup and config, not the prompt. — [selectorGenerator.ts](https://github.com/microsoft/playwright/blob/main/packages/injected/src/selectorGenerator.ts); [tab.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright-core/src/tools/backend/tab.ts)
- **License:** Apache-2.0 headers in the agent sources, and the repo license is Apache-2.0. — [generateAgents.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/agents/generateAgents.ts); [microsoft/playwright](https://github.com/microsoft/playwright)
- **Stability labelling:**
  - The docs page does not mark Test Agents experimental. — [docs source](https://github.com/microsoft/playwright/blob/main/docs/src/test-agents-js.md)
  - The `page.agent` / `perform` API existed in docs and code from Dec 2025 to Mar 2026 and was removed (`--run-agents` remains). — [#39626](https://github.com/microsoft/playwright/pull/39626)
  - Docs drift: the plan example uses the old format; the docs claim definitions live under `.github/`, and their Claude Code subagent example actually shows `--loop=vscode`. — [docs source](https://github.com/microsoft/playwright/blob/main/docs/src/test-agents-js.md)
- **Supported workaround for unsupported hosts.** For Cursor, the maintainer-suggested workaround is to hand-convert one of the existing outputs. — [#41563](https://github.com/microsoft/playwright/issues/41563)

### Inferences
- **Build or not.** Building Setup mode "on top of" the agents realistically means forking the three Markdown definitions into the product. Pin the Playwright version and re-diff the upstream definitions and tool schemas on each upgrade, rather than running `init-agents` blindly.
  - **Rules** (locator priority beyond the generator's own, Pay/Delete deny-lists, required assertions) can only be prompt-level, or enforced by your own tool proxy or MCP server in front of `playwright-test`. Upstream offers no hooks, and rejected server-side policy (#1541).
  - **Own tools:** add your MCP server's tools to each agent's tool list, for example data seeding, a safe-action proxy, or a compile-and-run validator.
- **Dependency risk.** The real dependency is the `playwright-test` server's private contract: hidden command, tool names, the journal's `intent`-sniffing, and pause IPC. It changes without release-note entries. The safer long-term coupling points are the documented public APIs: `ariaSnapshot({mode:'ai'})`, `getByRef`, `Locator.normalize`, `--debug=cli` and `playwright-cli`. With these a product can rebuild its own Planner/Generator loop with the same locator quality.

### Gaps
- No published deprecation or compatibility policy covers the agent definitions or the `playwright-test` MCP tool contract.
- I did not check whether `@playwright/mcp` shipped `--include-tools`/`--exclude-tools` after #1772 was closed.
