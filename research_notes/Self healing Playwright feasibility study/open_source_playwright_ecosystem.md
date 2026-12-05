# Open-source and Playwright-native options for self-healing / AI-assisted locator maintenance (as of 21 Oct 2026)

Method note: maturity figures were pulled on 2026-10-21. Sources were the GitHub REST API (stars, last push, releases, contributors), the npm registry and downloads API (weekly downloads = 2026-10-12 to 2026-10-18), PyPI/pypistats, and Docker Hub. Healenium and Playwright internals were verified by reading source files on GitHub. Healenium's `tree-comparing` internals came from the official `-sources.jar` on Maven Central, because no public GitHub repo exists. No package was installed or executed.

---

## Q1. What does Playwright officially provide (Test Agents, MCP, ARIA snapshots, locator/actionability guidance), and are the blueprint's claims about it accurate?

### Takeaway
Playwright ships three free official layers. The first is prevention: role, label and test-id locators, with auto-waiting and actionability checks. The second is structural baselines: ARIA snapshots. The third is agentic, maintenance-time repair: the Planner/Generator/Healer agent definitions plus the bundled MCP server and CLI. The Healer is an LLM coding-agent loop that runs the tests, debugs them, edits the test source, re-runs, and as a last resort marks the test `test.fixme()`. It is not same-execution runtime substitution. Playwright has declined to expose a public per-action instrumentation hook for runtime healing, and its maintainers point users to the agents instead. The blueprint's descriptions of these pages are accurate, with small corrections noted below.

### Cited Findings

#### Test Agents (Planner, Generator, Healer)
- Test Agents were introduced in **Playwright v1.56**, released 2025-10-06. The release note describes "three custom agent definitions designed to guide LLMs through the core process of building a Playwright test". The healer "executes the test suite and automatically repairs failing tests". The v1.56 notes list only `--loop=vscode`, `--loop=claude` and `--loop=opencode`. — [Playwright release notes (source)](https://github.com/microsoft/playwright/blob/main/docs/src/release-notes-js.md); [v1.56.0 release](https://github.com/microsoft/playwright/releases/tag/v1.56.0)
- The current docs page lists four loops: `vscode`, `claude`, `codex`, `opencode`. It says VS Code v1.105 (released 2025-10-09) "is needed for the agentic experience". It also says agent definitions "should be regenerated whenever Playwright is updated". It does not label the feature experimental. — [playwright.dev/docs/test-agents](https://playwright.dev/docs/test-agents)
- **The CLI source supports more loops than the docs list.** `program.ts` on `main` defines `init-agents --loop` choices `['claude','codex','copilot','opencode','vscode','vscode-legacy']`. `opencode`, `vscode-legacy`, `claude` and `codex` each have dedicated generators, and everything else, including `vscode` and `copilot`, falls through to `CopilotGenerator`. Other options are `-c/--config`, `--project` (the project used for the seed test) and `--prompts` (also emit prompt files). — [program.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/program.ts)
- Generated layout per the docs: agent definitions under `.github/`, Markdown plans in `specs/`, generated tests plus `seed.spec.ts` in `tests/`. The Planner outputs a Markdown plan. The Generator "verifies selectors and assertions live as it performs the scenarios". — [playwright.dev/docs/test-agents](https://playwright.dev/docs/test-agents)
- Docs description of the Healer: it replays failing steps, inspects the current UI for equivalent elements or flows, suggests a patch (locator update, wait adjustment, data fix), and re-runs "until it passes or until guardrails stop the loop". The output is a passing test or a skipped test "if the healer believes that functionality is broken". The docs do not describe the guardrails. — [playwright.dev/docs/test-agents](https://playwright.dev/docs/test-agents)
- **What the Healer actually is, from its source definition.** It is a Markdown agent file (`name: playwright-test-healer`, `model: sonnet`). Its tools are `search`, `edit`, and the `playwright-test/*` MCP tools `browser_console_messages`, `browser_evaluate`, `browser_generate_locator`, `browser_network_request(s)`, `browser_snapshot`, `test_debug`, `test_list` and `test_run`. Its workflow:
  1. Run all tests with `test_run`.
  2. Run `test_debug` on each failing test.
  3. Inspect the error and the page snapshot.
  4. Do root-cause analysis (selectors, timing, data, app changes).
  5. **Edit the test code**.
  6. Re-run after each fix and iterate until the test passes.

  If the error persists and the agent has high confidence the test is correct, it should "mark this test as test.fixme()" with an explanatory comment. It is told "Do not ask user questions, you are not interactive tool" and "Never wait for networkidle". The shipped prompt is simply "Run all my tests and fix the failing ones." — [playwright-test-healer.agent.md](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/agents/playwright-test-healer.agent.md); [playwright-test-heal.prompt.md](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/agents/playwright-test-heal.prompt.md)
- The agents directory also ships a `playwright-test-coverage.prompt.md` and a `copilot-setup-steps.yml`, so GitHub Copilot coding-agent setup is supported. — [agents directory](https://github.com/microsoft/playwright/tree/main/packages/playwright/src/agents)
- `npx playwright init-skills --loop claude|agents` installs three skills: `playwright-cli`, `playwright-component-testing` and `playwright-trace`. None of them is a healing skill. — [program.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/program.ts); [installSkills.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright-core/src/tools/utils/installSkills.ts)
- Agent-oriented additions since 1.56:
  - **1.59** (2026-04-01): `npx playwright test --debug=cli`, "perfect for automatically fixing tests in agentic workflows"; `npx playwright trace` CLI analysis; agentic video receipts; `Browser.bind`.
  - **1.60** (2026-05-11): `TestInfoError.errorContext` surfaces "the aria snapshot of the receiver at the time of an expect(...) matcher failure".
  - **1.62** (2026-07-24): Playwright now bundles the MCP server and `playwright-cli` (`npx playwright mcp`, `npx playwright cli`).
  - **1.64** (2026-10-07): `Page.getByRef` locates an element by an aria ref reported by `Page.ariaSnapshot` in `'ai'` mode.

  — [release notes](https://github.com/microsoft/playwright/blob/main/docs/src/release-notes-js.md); [releases](https://github.com/microsoft/playwright/releases)
- **Official stance on runtime healing.** Issue #37308 asked for a public instrumentation API (`onBeforeCall/onAfterCall/onError`) for "Monitoring & Self-Healing", noting the only route today is private `test._instrumentation`. Maintainer pavelfeldman replied "Our recommendation is to use Playwright Agents for that atm." A commenter answered that the agents do not support runtime self-healing: "The healer agent is for healing the test at maintenance phase." The issue was closed 2025-12-11 with no public API added. — [issue #37308](https://github.com/microsoft/playwright/issues/37308)
- Known Healer limitations from issues:
  - Running several healer agents in parallel against one `playwright-test` MCP server hangs, and a maintainer called this "not a supported scenario" (closed not_planned, 2026-03). — [issue #39235](https://github.com/microsoft/playwright/issues/39235)
  - A user reported that the Healer keeps asking questions despite its non-interactive instruction (closed not_planned, 2026-07). A maintainer suggested configuring agent permissions or trying 1.62 skills. — [issue #41954](https://github.com/microsoft/playwright/issues/41954)
  - A request for agents in C#/.NET was still open. — [issue #40560](https://github.com/microsoft/playwright/issues/40560)
- Maturity: microsoft/playwright has 98,229 stars, Apache-2.0 licence, latest release v1.64.1 (2026-10-14). `@playwright/test` had 46.6M weekly downloads and `playwright` 69.8M. — [GitHub](https://github.com/microsoft/playwright); [npm @playwright/test](https://www.npmjs.com/package/@playwright/test)

#### Playwright MCP server
- `@playwright/mcp` "uses Playwright's accessibility tree, not pixel-based input". It is "LLM-friendly. No vision models needed" and offers "Deterministic tool application". Vision (coordinate-based) is opt-in via `--caps vision`. Options include `--snapshot-mode` and `--snapshot-boxes`. Tools target "Exact target element reference from the page snapshot, or a unique element selector". The README notes coding agents increasingly prefer the CLI/skills route for token efficiency. — [microsoft/playwright-mcp README](https://github.com/microsoft/playwright-mcp)
- Maturity: 38,472 stars, Apache-2.0, v0.0.83 (2026-09-28), 3.47M weekly npm downloads. — [GitHub](https://github.com/microsoft/playwright-mcp); [npm @playwright/mcp](https://www.npmjs.com/package/@playwright/mcp)

#### ARIA snapshots
- ARIA snapshots "provide a YAML representation of the accessibility tree of a page". `toMatchAriaSnapshot` compares against a template, and "A template is a constraint, not necessarily a complete serialization". Matching supports partial matching, regex names, and `/children` modes (`contain` is the default; `equal` and `deep-equal` are stricter). Snapshots can be stored as separate `.aria.yml` files and updated with `--update-snapshots`. The docs caution the feature is "Not ideal for highly dynamic content". — [playwright.dev/docs/aria-snapshots](https://playwright.dev/docs/aria-snapshots)
- Version history from the release notes:
  - 1.49 (2024-11-18): ARIA snapshots introduced.
  - 1.50: separate YAML files.
  - 1.52: `/children` strict matching and `/url`.
  - 1.59: `Page.ariaSnapshot` with `depth`/`mode`.
  - 1.60: `boxes` option ("useful for AI consumption") and `toMatchAriaSnapshot` on Page.
  - 1.63: `Locator/Page.ariaSnapshotJSON` returns JSON.
  - 1.64: `Page.getByRef`.

  — [release notes](https://github.com/microsoft/playwright/blob/main/docs/src/release-notes-js.md)

#### Locators and actionability (verifying the blueprint)
- The locators page recommends user-facing attributes in this order: `getByRole` ("reflects how users and assistive technology perceive the page"), `getByText`, `getByLabel`, `getByPlaceholder`, `getByAltText`, `getByTitle`, `getByTestId`. It says "Testing by test ids is the most resilient way of testing" and "CSS and XPath are not recommended as the DOM can often change leading to non resilient tests". Locators are strict and are re-resolved before each action, and "Locators are the central piece of Playwright's auto-waiting and retry-ability". `testIdAttribute` is configurable, and `locator.or()/and()` exist. — [playwright.dev/docs/locators](https://playwright.dev/docs/locators)
- The actionability checks are Visible, Stable (same bounding box for two animation frames), Receives Events (hit target), Enabled, and Editable. Which checks apply depends on the action; for example click checks Visible, Stable, Receives Events and Enabled, while fill checks Visible, Enabled and Editable. "If the required checks do not pass within the given timeout, action fails with the TimeoutError", and `force` disables non-essential checks. — [playwright.dev/docs/actionability](https://playwright.dev/docs/actionability)
- `page.addLocatorHandler` was added in v1.42 (2024-02-27). It registers a callback for overlays that block actions, an official deterministic recovery hook for one failure class. — [release notes](https://github.com/microsoft/playwright/blob/main/docs/src/release-notes-js.md)

#### Blueprint claim check (blueprint §6.1–6.3)
- "Planner/Generator/Healer"; "Healer: Debug/replay failure, propose edits to test source, rerun"; "`init-agents --loop=...` for VS Code, Claude Code, Codex and OpenCode"; "Installation does not mean ordinary Playwright tests start silently self-healing at runtime". All are **verified** against the [docs](https://playwright.dev/docs/test-agents), the [healer source](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/agents/playwright-test-healer.agent.md) and [#37308](https://github.com/microsoft/playwright/issues/37308). Corrections:
  - The Healer directly **edits** files (it has the `edit` tool) rather than only proposing.
  - "Skipped" is implemented as `test.fixme()`.
  - The CLI also accepts `copilot` and `vscode-legacy`.
- "Auto-waiting for visible, stable, enabled and event-receiving states", "re-resolving locators", and the role/label/test-id recommendation are **verified**. — [actionability](https://playwright.dev/docs/actionability); [locators](https://playwright.dev/docs/locators)

### Inferences
- Playwright's free official stack covers the blueprint's "deterministic-first" prevention layer, a baseline mechanism (ARIA snapshots), and an LLM "patch and rerun" maintenance loop. It does **not** cover same-run runtime substitution, a locator registry, or promotion modes. Without a public action-level hook, any runtime healer must wrap `page`/`Locator` through a fixture or wrapper, which is exactly the blueprint's chosen design.
- The trend from 1.59 to 1.64 is toward giving coding agents better failure context (aria snapshot in `errorContext`, the `'ai'` snapshot mode with refs, `getByRef`, CLI debugging, trace CLI). That makes agentic repair cheaper over time, which is the main free substitute for the proposed product.
- The Healer's quality depends on the model and agent the user brings. Playwright ships only instructions and tools.

### Gaps
- No public adoption figures for Test Agents, such as how many repos contain `playwright-test-healer` files.
- The Healer's "guardrails" are not specified anywhere beyond the agent prompt (no iteration cap or diff-size limit was found in the agent file).
- No published accuracy or false-fix rate for the Healer.
- The docs and the CLI disagree on supported loops; I did not determine whether `copilot` is officially documented elsewhere.

---

## Q2. How does Healenium actually work (verified from source), and does it support Playwright in 2026?

### Takeaway
Healenium (EPAM, Apache-2.0) is a Selenium/Appium runtime healer. It saves the DOM path of every successfully found element to a Postgres-backed service. When `findElement` throws `NoSuchElementException`, it scores every node of the current DOM using LCS path similarity plus a weighted tag/id/class/text/attribute heuristic. It then builds a CSS selector that matches exactly one element and returns that element **in the same execution**. All the blueprint's source claims are verified. The `tree-comparing` weights are now known: tag 100, LCS-path 100, id 50, class 40, text 30, other attributes 30, index 0; the result is normalised to [0,1], and default score-cap is 0.6 in code (0.5 in the README example). **Playwright support exists only in paid "Healenium Pro"** via a closed-source `hlm-playwright-proxy` WebSocket service. The open-source components only route to it.

### Cited Findings

#### Architecture and flow (verified in source)
- Docs: on success Healenium "saves a successful locator in the storage to use it as a baseline". On failure it "catches NoSuchElement exception, triggers the LSC algorithm" (sic), "takes the locator with the highest score and performs an action with this locator", and produces a report with screenshot and feedback. — [How Healenium works](https://healenium.io/docs/how_healenium_works)
- The processor chain for `findElement`, as built by `ProcessorConfig.findElementChainProcessor()`, is:
  1. `FindElementProcessor`
  2. `GetReferenceElementsProcessor`
  3. `HealingProcessor`
  4. `ImitateProcessor`
  5. `FillMetricsProcessor`
  6. `SaveHealingResultsProcessor`

  `findElements` uses `HealingElementsProcessor` and has no imitation step. — [ProcessorConfig.java](https://github.com/healenium/healenium-web/blob/master/src/main/java/com/epam/healenium/config/ProcessorConfig.java)
- `FindElementProcessor` calls `driver.findElement(context.getBy())`. On success it records the element id and calls `engine.saveElements(...)`, which persists the reference. On `NoSuchElementException` it stores the exception, or rethrows it if inside a wait command. **Blueprint claim verified.** — [FindElementProcessor.java](https://github.com/healenium/healenium-web/blob/master/src/main/java/com/epam/healenium/processor/FindElementProcessor.java)
- `GetReferenceElementsProcessor` is not mentioned in the blueprint. It honours enable/disable-healing lists, then fetches stored reference paths and `unsuccessfulLocators` from the backend, keyed by locator, action and a URL key (an MD5 of selector, action and URL key is used for the enable/disable lookup). — [GetReferenceElementsProcessor.java](https://github.com/healenium/healenium-web/blob/master/src/main/java/com/epam/healenium/processor/GetReferenceElementsProcessor.java)
- `HealingProcessor.validate()` rethrows the original exception if there are no stored reference paths ("There is no reference data to selector in the database… you have to run successful tests"). `execute()` takes `engine.pageSource()`, parses it into a `Node` tree, and calls `healingService.findNewLocations` per reference path. **Blueprint claim verified.** — [HealingProcessor.java](https://github.com/healenium/healenium-web/blob/master/src/main/java/com/epam/healenium/processor/HealingProcessor.java)
- `HealingService.findNewLocations` constructs `new PathFinder(new LCSPathDistance(), new HeuristicNodeDistance())`, calls `findScoresToNodes`, then `getSortedNodes(..., 1000, scoreCap)`, maps nodes to locators, and `.limit(recoveryTries)`. **Blueprint claim verified.** — [HealingService.java](https://github.com/healenium/healenium-web/blob/master/src/main/java/com/epam/healenium/service/HealingService.java)
- How `HealingService.toLocator` turns a scored node into a usable locator (same source):
  - It tries CSS selectors at six detail levels in order: TAG+ID; TAG+CLASS; PARENT+TAG+ID+CLASS; PARENT+TAG+CLASS+POSITION; PARENT+TAG+ID+CLASS+ATTRIBUTES; PATH.
  - Alternatively it tries XPath, but only when `selectorType` is xpath, and that goes through the **paid** hlm-ai service.
  - It accepts the first selector that returns **exactly one element** not already used in this context and not in the stored `unsuccessfulLocators`.
  - The top 10 candidates are kept for metrics.

  — [HealingService.java](https://github.com/healenium/healenium-web/blob/master/src/main/java/com/epam/healenium/service/HealingService.java)
- `ImitateProcessor` is not mentioned in the blueprint. It throws the original `NoSuchElementException` if no candidate cleared the score cap. Otherwise it sends the target node and the user's original locator to the `hlm-selector-imitator` service, which produces a replacement locator in the user's own selector style. — [ImitateProcessor.java](https://github.com/healenium/healenium-web/blob/master/src/main/java/com/epam/healenium/processor/ImitateProcessor.java)
- `SaveHealingResultsProcessor` logs "Using healed locator", screenshots the main healed element, adds it to `context.getElements()` (the element returned to the test), and calls `restClient.healRequest(context)`. **Blueprint claim verified.** — [SaveHealingResultsProcessor.java](https://github.com/healenium/healenium-web/blob/master/src/main/java/com/epam/healenium/processor/SaveHealingResultsProcessor.java)
- `RestClient` talks to three services: the backend (`hlm.server.url` + `/healenium`), the imitator (`hlm.imitator.url` + `/imitate`) and an AI service (`hlm.ai.url` + `/healenium-ai`). Calls include `saveElements`, `GET /elements`, `POST /healing`, `getReferenceElements`, `imitate`, `POST /report/init/{sessionId}` and `POST /selectors/xpath`. The xpath call errors with "You must have a paid hlm-ai service". **Blueprint claim verified**, plus the AI and imitator roles it omits. — [RestClient.java](https://github.com/healenium/healenium-web/blob/master/src/main/java/com/epam/healenium/client/RestClient.java)
- Defaults in code are `recovery-tries = 1`, `score-cap = .6`, `heal-enabled = true`, `backlight-healing = true`, backend on `localhost:7878`, imitator on `:8000`, AI on `:6565`. The README example instead uses `score-cap = 0.5` and describes it as healing when the "probability of match with target one is >=50%". — [application.conf](https://github.com/healenium/healenium-web/blob/master/src/main/resources/application.conf); [healenium-web README](https://github.com/healenium/healenium-web). The sibling note's "0.5" comes from the README; the shipped code default and the docker-compose `SCORE_CAP` are 0.6. — [docker-compose.yaml](https://github.com/healenium/healenium/blob/master/docker-compose.yaml)

#### `tree-comparing` algorithm (read from Maven Central sources jar)
- healenium-web 3.5.8 pins `tree-comparing` `0.4.14`. That is also the latest release on Maven Central, last updated 2024-07-13. There is no public GitHub repo; a GitHub code search for `HeuristicNodeDistance` finds only consumers. — [pom.xml](https://github.com/healenium/healenium-web/blob/master/pom.xml); [Maven Central tree-comparing 0.4.14 sources](https://repo1.maven.org/maven2/com/epam/healenium/tree-comparing/0.4.14/tree-comparing-0.4.14-sources.jar)
- **The `Node` model** has fields `tag`, `id`, `classes`, `index`, `otherAttributes`, `innerText`, `parent` and `children`. `Node.equals`/`hashCode` use **only `tag` and `id`**. — [tree-comparing sources jar](https://repo1.maven.org/maven2/com/epam/healenium/tree-comparing/0.4.14/tree-comparing-0.4.14-sources.jar)
- **`LCSPathDistance`** is the classic dynamic-programming longest common subsequence over the two root-to-node arrays, with node equality defined as (tag, id). — same source
- **`PathFinder.findScoresToNodes`**:
  1. Enumerates every root-to-leaf path in the new DOM.
  2. Computes LCS against the stored path and drops paths with LCS < 1.
  3. Sets `pathLengthToCheck = min(maxLCS, storedPathLength)`.
  4. For each leaf path, takes the nodes from index (LCS−1) down to the leaf as candidates.
  5. Scores each candidate against the stored target node with `HeuristicNodeDistance` and groups them by score.

  `getSortedNodes` sorts by descending score, filters `score >= scoreCap` (a cap > 1 is ignored with a warning) and limits the count. — same source
- **`HeuristicNodeDistance.distance`**, the exact weights:
  - Constants: `POINTS_FOR_TAG=100`, `POINTS_FOR_LCS=100`, `POINTS_FOR_ID=50`, `POINTS_FOR_CLASS=40`, `POINTS_FOR_VALUE=30` (innerText), `POINTS_FOR_OTHER_ATTRIBUTE=30`, `POINTS_FOR_INDEX=0`. Maximum = 350; the final score is `score/350`.
  - Hard gate: the score is 0 if `curPathHeight==0`, or if `curPathHeight>5` and `LCS/curPathHeight < 0.7`.
  - LCS term: `LCS/curPathHeight × 100`.
  - Tag: +100 on a case-insensitive tag match.
  - Index: weight 0, so position has no effect.
  - Id: `50 × LevenshteinSimilarity` (threshold 0.3), only when both ids are non-null.
  - Text: `30 × LevenshteinSimilarity(innerText)` (threshold 0.3).
  - Classes: `40 × |intersection|/|union|`, plus a fuzzy Levenshtein term (threshold 0.75) for the differing classes. Total capped at 40; the full 40 is awarded if neither node has classes.
  - Other attributes: the average over the union of attribute names of `30 × LevenshteinSimilarity` (threshold 0.75); the full 30 if there are no attributes.
  - Levenshtein similarity = `(len − dist)/len`, lowercased. It is 0 if the distance exceeds `len×threshold+1`, and "true"/"false" values must match exactly.

  — [tree-comparing sources jar](https://repo1.maven.org/maven2/com/epam/healenium/tree-comparing/0.4.14/tree-comparing-0.4.14-sources.jar)

#### Playwright support in 2026
- The Healenium GitHub org now holds public Playwright example repos:
  - `healenium-example-playwright-nodejs` (pushed 2026-10-19)
  - `-javascript`, `-java` ("Healenium Playwright Proxy Java example"), `-python` and `-dotnet`
  - `healenium-demo-playwright-javascript` ("Healenium Pro Playwright JS tests for demo")
  - `healenium-robot-framework-pw-example`

  All have 0 stars. — [github.com/healenium](https://github.com/healenium)
- The examples connect Playwright through `connectOptions.wsEndpoint: 'ws://localhost:8080/playwright-proxy'` (JS/TS) or `ws://localhost:8095/hlm-playwright-proxy` (Java). They link to `github.com/healenium/healenium-playwright-proxy`, and you can optionally run `npx playwright run-server` behind it. — [healenium-example-playwright-nodejs](https://github.com/healenium/healenium-example-playwright-nodejs); [healenium-example-playwright-java](https://github.com/healenium/healenium-example-playwright-java)
- `healenium/healenium-playwright-proxy` returns **404** via the GitHub API, meaning it is private or nonexistent. The public Docker Hub `healenium` namespace has no Playwright proxy image. It does list `hlm-backend` (455k pulls), `hlm-selector-imitator` (256k) and `hlm-proxy` (68k). — [Docker Hub healenium](https://hub.docker.com/u/healenium); [GitHub API check](https://api.github.com/repos/healenium/healenium-playwright-proxy)
- The open-source `healenium-proxy` (v2.2.1, 2026-03-25) has `proxy.test.platform: ${TEST_PLATFORM:selenium}` (comment: "selenium, playwright"). It routes `/hlm-playwright-proxy/**` to `${PLAYWRIGHT_PROXY_SERVICE:http://localhost:8095}` and exposes Playwright-only settings `NODE_PATH_SHORTCUT`, `HEALING_SCREENSHOT` and `HEALING_HIGHLIGHT`. It is a **router** to a separate service; it contains no Playwright healing logic. — [application.yml](https://github.com/healenium/healenium-proxy/blob/master/src/main/resources/application.yml); [SettingsService.java](https://github.com/healenium/healenium-proxy/blob/master/src/main/java/com/epam/healenium/healenium_proxy/service/SettingsService.java)
- AWS Marketplace "Healenium Pro with Playwright" details:
  - It describes itself as "a self-healing test automation platform for Playwright".
  - Version 2.2.1-pro-playwright.
  - Usage: set `wsEndpoint` to the instance IP + `/hlm-playwright-proxy`.
  - It "automatically replaces broken locators with optimal alternatives" and adds AI analysis plus automatic GitHub PRs.
  - Billed hourly (recommended c5.2xlarge at $1.142/hr) with a 1-month free trial.
  - It "extends the open-source Healenium with enterprise features".

  — [AWS Marketplace: Healenium Pro with Playwright](https://aws.amazon.com/marketplace/pp/prodview-wlgy6tefkd2au)
- Healenium AI (Pro) "combines AI-powered locator handling with GitHub integration". It finds the failed locator in your repo and opens a PR. "Healenium does not bundle its own LLM", so it is bring-your-own key. "AI is used selectively only where it is required." — [healenium.io/docs/ai](https://healenium.io/docs/ai)
- The how-it-works docs page shows a "Playwright-Proxy" sidebar link, but `https://healenium.io/docs/playwright-proxy` returned 404 when fetched. — [How Healenium works](https://healenium.io/docs/how_healenium_works)
- I found no community open-source Healenium port for Playwright. A GitHub code search for `HeuristicNodeDistance` found only healenium-web and one fork. — [GitHub code search](https://github.com/search?q=HeuristicNodeDistance&type=code)

#### Maturity
- healenium-web has 201 stars, Apache-2.0 licence, release 3.5.8 (2026-03-04) and was last pushed 2026-10-06. healenium (compose/umbrella) has 166 stars; healenium-backend 3.5.1 (2026-03-25); healenium-proxy 2.2.1 (2026-03-25); healenium-appium 39 stars. The `healenium-idea` IntelliJ plugin, which updates locators in code, was last pushed 2024-05-02 and is **stale**. — [github.com/healenium](https://github.com/healenium)

### Inferences
- Healenium's heuristic is DOM/attribute-centric and **not accessibility-aware**. Role and accessible name enter only if they happen to be raw attributes (`role=`, `aria-label=`), and the path matcher ignores classes entirely. A Playwright-native equivalent built on `getByRole` and accessible names would differ in substance, not just in language.
- The score is a normalised heuristic (`score/350`), not a calibrated probability. The README's "probability of match" wording is misleading, which supports the blueprint's caution.
- Index has zero weight and the gate is strict once path height exceeds 5, so long-path pages with heavy wrapper changes may score 0. This is inferred from the code; I did not test it.
- "Healenium for Playwright" exists as a paid AWS AMI product. A free, open-source "Healenium for Playwright" (the sibling notes' Wedge E) is therefore still unoccupied in open source, but no longer unoccupied commercially.

### Gaps
- The Healenium Pro Playwright proxy is closed source, so its matching algorithm, whether it reuses tree-comparing, and its handling of Playwright `getByRole` locators could not be verified.
- The correct URL of the Healenium "Playwright-Proxy" docs page could not be found.
- No independent accuracy data for Healenium healing was found.

---

## Q3. Which AI browser-automation libraries usable with Playwright offer caching or "self-healing", and how do they heal?

### Takeaway
The mature, actively maintained options are **Stagehand** and **Midscene.js** in TypeScript, and **Skyvern** and **browser-use** in Python. They heal **natural-language intents**, not existing locators. Stagehand and Midscene cache resolved selectors or XPaths and deterministically replay them, falling back to the LLM when replay fails. Skyvern offers "selector first, AI fallback". auto-playwright, ZeroStep, Shortest, LaVague and Magnitude's test runner are stale or abandoned. None offers a persistent, versioned registry with approval workflows for an existing Playwright locator suite.

### Cited Findings

| Project | Lang / licence | Stars; last release or push | Downloads | Heals how | LLM? | Status |
|---|---|---|---|---|---|---|
| Stagehand (Browserbase) | TS (+Python, Go SDKs) / MIT | 25,771; npm 4.3.0 (2026-10-20); 48 contributors | 884,576/wk npm | AI `act()` with cache replay, then LLM re-inference (runtime, same execution) | Yes | Active |
| Midscene.js (web-infra-dev / ByteDance) | TS / MIT | 15,354; v1.16.2 (2026-10-21); 87 contributors | 39,601/wk `@midscene/web` | Vision-model locate with plan/XPath cache, AI fallback | Yes (vision) | Active |
| Skyvern | Python / **AGPL-3.0** | 23,243; v1.0.56 (2026-10-14) | ~5.9k/month PyPI | Playwright-compatible SDK; selector-first, AI fallback | Yes (vision LLM) | Active |
| browser-use | Python / MIT | 118,768; 0.13.13 (2026-10-15) | ~8.06M/month PyPI | Autonomous agent; not a locator healer | Yes | Active |
| TestZeus Hercules | Python / **AGPL-3.0** | 1,192; 1.0.2 (2026-08-03) | 139/month PyPI | Gherkin-driven agent on Playwright | Yes | Active, small |
| Magnitude (browser-agent) | TS / Apache-2.0 | 4,134; `magnitude-test@0.3.13` (2026-02-08) | 3,256/wk `magnitude-test`; 7,581/wk `magnitude-core` | Vision-first agent; caching "in progress" | Yes (vision) | **Stale (no push since Feb 2026; org pivoted)** |
| Shortest (Antiwork) | TS / MIT | 5,693; v0.4.9 (2025-04-01) | 4,687/wk | NL tests on Playwright via Anthropic | Yes | **Dormant** |
| auto-playwright | TS / MIT | 848; v1.16.1 (2025-05-01), last commit 2025-07-08 | 3,543/wk | `auto("instruction", {page,test})` via OpenAI | Yes | **Stale** |
| ZeroStep | TS / MIT (client) | GitHub repo now 404; npm 0.1.5 (2023-12-08) | 6,599/wk | `ai()` calls via hosted zerostep.com | Yes (hosted) | **Abandoned** |
| LaVague | Python / Apache-2.0 | 6,392; last push 2025-01-21 | — | "Compiles" instructions into Selenium/Playwright code | Yes | **Abandoned** |

Sources for the table: GitHub API repo/release data for [Stagehand](https://github.com/browserbase/stagehand), [Midscene](https://github.com/web-infra-dev/midscene), [Skyvern](https://github.com/Skyvern-AI/skyvern), [browser-use](https://github.com/browser-use/browser-use), [Hercules](https://github.com/test-zeus-ai/testzeus-hercules), [Magnitude browser-agent](https://github.com/magnitudedev/browser-agent), [Shortest](https://github.com/antiwork/shortest), [auto-playwright](https://github.com/lucgagan/auto-playwright), [LaVague](https://github.com/lavague-ai/LaVague); npm pages for [@browserbasehq/stagehand](https://www.npmjs.com/package/@browserbasehq/stagehand), [@midscene/web](https://www.npmjs.com/package/@midscene/web), [auto-playwright](https://www.npmjs.com/package/auto-playwright), [@zerostep/playwright](https://www.npmjs.com/package/@zerostep/playwright), [@antiwork/shortest](https://www.npmjs.com/package/@antiwork/shortest), [magnitude-test](https://www.npmjs.com/package/magnitude-test); [pypistats](https://pypistats.org/).

#### Stagehand: how its healing works (source-verified)
- The README says "act() self-heals when the site redesigns its form", and `observe()` "returns real selectors, so credentials never reach the model". — [Stagehand README](https://github.com/browserbase/stagehand)
- Two layers, both from the `act` service source:
  1. **Cache replay.** `replayCachedActions` "Replays cached actions deterministically — no LLM involved. Any failure throws so the cache intercept falls back to the full inference pipeline, which doubles as the self-heal path for stale cached selectors."
  2. **`selfHeal`.** When a deterministic action fails and `selfHeal` is on, `selfHealAction` re-captures the page snapshot (accessibility tree plus an xpath map), asks the LLM again with the action description, and performs the action on the new selector. Errors are reported as "Failed to perform act after self-heal".

  — [actService.ts](https://github.com/browserbase/stagehand/blob/main/packages/extension/services/actService.ts)
- The constructor reference says `selfHeal` has "Default: true". The internal service function defaults to `false` when the option is not passed. The effective default depends on how the constructor forwards it, which I did not verify. — [stagehand.mdx reference](https://github.com/browserbase/stagehand/blob/main/packages/docs/v3/references/stagehand.mdx); [actService.ts](https://github.com/browserbase/stagehand/blob/main/packages/extension/services/actService.ts)
- Caching:
  - A local `cacheDir` "saves every action and agent step to a local file on first run" and replays "with no LLM calls, no token cost".
  - The Browserbase server cache key is "generated from the instruction, page content, and options", and a changed page means no cache HIT.
  - The server cache service ships the raw accessibility tree, and "the API server owns all cache-key computation (DOM shaping/hashing, URL normalization)… and the Redis read/write".

  — [Stagehand caching docs](https://docs.stagehand.dev/v3/best-practices/caching); [cacheService.ts](https://github.com/browserbase/stagehand/blob/main/packages/extension/services/cacheService.ts)

#### Midscene.js
- Caching works at two levels:
  - Plan cache for `ai`/`aiAct`, keyed by prompt.
  - For `aiLocate`/`aiTap` on web, "the location prompt is the key, and the stored value is the element's XPath", re-verified on the next run. Files live in `./midscene_run/cache/*.cache.yaml`.
- Strategies are read-write, read-only and write-only. On a miss or a changed DOM it will "fall back to using AI services". `aiQuery`/`aiAssert` are never cached.
- The docs caution that caching "is not a tool for ensuring long-term script stability". Playwright integration is via `PlaywrightAiFixture` / `PlaywrightAgent`.

— [midscenejs.com/caching](https://midscenejs.com/caching); [Midscene README](https://github.com/web-infra-dev/midscene)
- It is vision-driven: Midscene "locates elements by their appearance and position". — [Midscene README](https://github.com/web-infra-dev/midscene)

#### Skyvern
- Skyvern "provides a Playwright-compatible SDK that adds AI functionality on top of playwright". It offers three modes. Mode 3 is "AI fallback - tries selector first, falls back to AI if it fails", e.g. `page.click("#submit-btn", prompt="Click the Submit button")`. — [Skyvern README](https://github.com/Skyvern-AI/skyvern)

#### Others
- browser-use depends on `cdp-use==1.4.5`. Its Playwright test dependency is commented out ("not actually needed I think"), so it is CDP-based rather than a Playwright plugin. — [browser-use pyproject.toml](https://github.com/browser-use/browser-use/blob/main/pyproject.toml)
- Magnitude's README lists "Deterministic runs via native caching system *(in progress)*". The org's flagship repo `magnitudedev/magnitude` now describes itself as "an open source inference engine…2x faster than Ollama". — [magnitudedev/browser-agent](https://github.com/magnitudedev/browser-agent); [magnitudedev/magnitude](https://github.com/magnitudedev/magnitude)
- Shortest is "Built on Playwright". Its latest commits are housekeeping (2026-05-21) and a 2025-08 API-key fix. — [antiwork/shortest](https://github.com/antiwork/shortest); [commits](https://github.com/antiwork/shortest/commits)
- ZeroStep's npm README says "Supercharge your Playwright tests with AI. Learn more at https://zerostep.com". The npm repository URL points to `zerostep-ai/zerostep`, which no longer resolves via the GitHub API. — [@zerostep/playwright](https://www.npmjs.com/package/@zerostep/playwright)
- LaVague describes an "Action Engine which 'compiles' these instructions into action code, e.g., Selenium or Playwright". — [LaVague README](https://github.com/lavague-ai/LaVague)
- Hercules says "Hercules uses Playwright to interact with web pages" and provides "Full Playwright API access". — [testzeus-hercules README](https://github.com/test-zeus-ai/testzeus-hercules)

### Inferences
- Stagehand's "cached selector, deterministic replay, LLM on failure, re-cache" loop is the closest mature, free analogue to the blueprint's "deterministic-first, AI-last" runtime fallback. Its unit of identity, however, is an NL instruction plus page content, not a logical locator key in an existing `getByRole` suite. It has no promotion or approval modes and no versioned registry; the server cache is Browserbase-hosted.
- Teams adopting these libraries rewrite steps as NL intents. That is a migration, not a drop-in for existing locator-heavy suites, which leaves room for a "keep your locators, add healing" product.
- Several 2024-era "AI for Playwright" libraries (ZeroStep, auto-playwright, Shortest, LaVague) went dormant. Monetisation and maintenance of a free AI-testing layer is hard, which is a caution for the founder.

### Gaps
- I did not verify whether Stagehand v4 still accepts a Playwright `Page` directly. The current code uses its own CDP "understudy" layer, and its README markets a speed comparison with Playwright.
- No accuracy or wrong-element data was found for any of these libraries' self-heal paths.
- Skyvern's TypeScript SDK parity with the Python AI-fallback mode was not checked.

---

## Q4. Which npm/GitHub packages are explicitly marketed as "Playwright self-healing" or "healing locators", and how mature are they?

### Takeaway
There is a crowded long tail of 2025–2026 packages that already implement most of the proposed design: fixture or wrapper runtime healing, fingerprint stores, deterministic scoring with optional LLM tie-breaking, JSON heal reports, record-only/heal/off modes, and patch generation. **Every one has a single maintainer (two or three contributors at most), 0–7 GitHub stars, and at most about 510 weekly npm downloads.** None has meaningful adoption. Several are proprietary or unpublished despite open repos.

### Cited Findings

| Package / repo | What it does (per README) | Heal mode | LLM | Licence | npm wk dl | Stars / contrib. | Created → last publish/push |
|---|---|---|---|---|---|---|---|
| [healwright](https://www.npmjs.com/package/healwright) / [amrsa1/healwright](https://github.com/amrsa1/healwright) | Wraps the page via `createHealingFixture()`; when a selector breaks, "AI analyzes the page and finds the right element"; an AI-only mode; caches healed selectors | Runtime, same run | Yes: OpenAI, Anthropic, Google, Ollama | MIT | 510 | 7 / 3 | 2026-01-28 → 1.8.0 on 2026-08-20 |
| [@ia-qa/self-healing](https://www.npmjs.com/package/@ia-qa/self-healing) / [JcJamet/ia-qa-heal](https://github.com/JcJamet/ia-qa-heal) | CLI `map → diff/run`: "runs your suite, watches it break, diffs the live app against your baseline, rewrites the dead selectors, then re-runs the suite to verify"; "The verdict is deterministic — no model decides"; accessibility-tree page mapper; local MCP server; reads Playwright/Cypress/Selenium | Baseline reconciliation, then code patch, then rerun | No for the verdict | MIT | 227 | 1 / 1 | 2026-07-16 → 1.37.0 on 2026-10-18 (115 versions) |
| [@vijaypjavvadi/pw-self-heal](https://www.npmjs.com/package/@vijaypjavvadi/pw-self-heal) / [repo](https://github.com/javvadivijayprasad/pw-self-heal) | `withSelfHealing(base)`; in-process; "trained 17-feature similarity model" (ONNX); heuristic, ML and hybrid modes; the action is retried and the heal logged; LLM fallback "on the roadmap" | Runtime, same run | Not yet | MIT | 207 | 1 / 1 | 2026-07-02 → 1.3.0 on 2026-10-18 |
| [playwright-healer](https://www.npmjs.com/package/playwright-healer) | "heal broken selectors using heuristics and DOM analysis"; repo URL is a placeholder (`your-org`) | Runtime | No | MIT | 93 | — | single version 0.1.0, 2025-04-24 (**stale/stub**) |
| [@mydiyaai/playwright](https://www.npmjs.com/package/@mydiyaai/playwright) (AscendQE) | Drop-in replacement for `@playwright/test`; "Most breakages are healed with no API key"; then "offers to write the fix into your source"; sets `actionTimeout` | Runtime, then source fix | Optional | **Proprietary** ("SEE LICENSE IN LICENSE"), no repo | 67 | — | 2026-09-25 → 0.5.1 on 2026-10-11 |
| [locatorpro-playwright](https://www.npmjs.com/package/locatorpro-playwright) | "35-priority intelligent selector generation" | Runtime | No | MIT | 29 | 1 | 2025-08 → 2025-09-29 (stale) |
| [self-healing-playwright](https://www.npmjs.com/package/self-healing-playwright) | "AI-powered healing strategies" | Runtime | Yes | MIT, no repo | 26 | — | 2025-04 (stale) |
| [playwright-locator-self-healing](https://www.npmjs.com/package/playwright-locator-self-healing) / [repo](https://github.com/davidTharwat23/playwright-locator-self-healing) | "Conservative, safety-first"; failure classification first; weighted scoring (testid, id, role, accessible name, text, label, placeholder, type, tag) with a hard tag gate; requires "exactly one visible element"; healing-history hints; reporter writes `.healing/healing-report.json`; `SELF_HEALING` flag is a no-op when off; zero deps | Runtime, same run | No | MIT | 9 | 0 / 1 | 2026-09-29 → 0.3.1 on 2026-10-01 |
| [playwright-self-healing](https://www.npmjs.com/package/playwright-self-healing) | "Automatically recovers from broken selector[s]" | Runtime | ? | MIT | 4 | — | 2026-06-08 |
| [locator-heal](https://www.npmjs.com/package/locator-heal) / [repo](https://github.com/umairiftikhar-qa/locator-heal) | `createHealer(page, {store:'./.heal/fingerprints.json'})`; fingerprints testid/id/role/aria-label/text/labels/DOM path; `confidenceThreshold` 0.6; **modes `heal` / `record-only` / `off`**; console/JSON reporter; "no LLM fallback" | Runtime, same run | No | MIT (per repo) | 3 | 1 / 2 | 2026-06-26 → 0.1.1 |
| [@testnexus/locatai](https://www.npmjs.com/package/@testnexus/locatai) | "When locators fail, AI automatically find[s]…" | Runtime | Yes | MIT | 3 | repo 404 | 2026-04-14 |
| [@testzombie/playwright](https://www.npmjs.com/package/@testzombie/playwright) | "Self-healing Playwright adapter for TestZombie AI" (vendor adapter) | ? | Yes | Apache-2.0 | 10 | repo 404 | 2026-09-22 → 2026-10-20 |
| [playwright-selfheal](https://www.npmjs.com/package/playwright-selfheal), [playwright-selfheal-ai](https://www.npmjs.com/package/playwright-selfheal-ai) | AI self-healing locators | Runtime | Yes | MIT | 10 / 2 | — | 2025-09 (stale) |
| [@qualestech/playwright-healer](https://www.npmjs.com/package/@qualestech/playwright-healer) | "AI-powered self-healing locator agent" | ? | Yes | **UNLICENSED** | 1 | — | 2026-06 |
| **Relocator** — [yurihypnosis/playwright-healer](https://github.com/yurihypnosis/playwright-healer) (GitHub only) | `withRelocator(base)` fixture; fingerprints "role, text, attributes, structure, position — into a git-committable JSON file"; scores with the **Similo** algorithm in-page (~3 ms); "adopts the winner only when it is a statistically clear match"; `relocator-patch` emits a reviewable diff (`--write`, `--format md`); "Ambiguous ties can optionally go to an LLM (Anthropic, or Ollama)… with the top candidates… cached across runs"; claims 0.00% wrong-element heals and 4/4 deleted targets refused on its own harness, and reproduces Similo 734/804 | Runtime, same run, then patch diff | Optional, bounded top-K | Apache-2.0 | **not on npm** (`@relocator/playwright` returns nothing) | 1 / 1 | 2026-07-06 |
| [ShantanuVr/playwright-self-healing-framework](https://github.com/ShantanuVr/playwright-self-healing-framework) | Semantic fingerprint (tag, id, classes, attrs, text, label, parent/sibling text); cheerio parse of `page.content()`; six normalised sub-scores; reports keyed by page-object field (`checkout.submitButton`); "full JSON audit trail" | Runtime | No ("deterministically, offline") | MIT | — | 2 / 1 | 2026-04-24 |
| [NihadMemmedli/quorvex_ai](https://github.com/NihadMemmedli/quorvex_ai) | "Convert plain English test specs into self-healing Playwright tests using AI" | Generation plus heal | Yes | MIT | — | 45 / 5 | 2026-02-28 → 2026-08-02 |
| [rundom-tech/testergizer-open-core](https://github.com/rundom-tech/testergizer-open-core) | "AI-augmented, Playwright-powered… self-healing locators, DOM snapshots" (open-core) | ? | Yes | Apache-2.0 | — | 12 | → 2026-04-30 |

Sources: npm registry metadata and downloads API (`https://registry.npmjs.org/<pkg>`, `https://api.npmjs.org/downloads/point/last-week/<pkg>`) for each package linked above; GitHub API for stars, creation dates and contributors; quoted README text from the linked repo or npm page.

- Relocator cites the Similo algorithm (TOSEM 2023) and its dataset. — [Relocator README](https://github.com/yurihypnosis/playwright-healer); [Similo paper (arXiv 2208.00677)](https://arxiv.org/abs/2208.00677); [SimiloLLM dataset](https://github.com/michelnass/SimiloLLM)

### Inferences
- Taken together, these free packages already demonstrate every mechanical piece of the blueprint:
  - fixture/wrapper same-run healing (Relocator, pw-self-heal, playwright-locator-self-healing, locator-heal, healwright);
  - fingerprint baselines in git-committable JSON (Relocator, locator-heal);
  - deterministic-first with bounded LLM top-K tie-breaks (Relocator);
  - failure classification before healing (playwright-locator-self-healing);
  - report-only / heal / off modes (locator-heal);
  - patch generation for review (Relocator, @ia-qa, @mydiyaai);
  - baseline-diff reconciliation with verification rerun (@ia-qa).
- What is **not** available free and mature: a well-maintained, widely adopted, multi-maintainer library with independent accuracy evidence. Also missing are logical locator keys decoupled from selector strings in a versioned registry, and approval/promotion workflow tooling.
- The flood of near-identical single-author packages created in 2026 (many likely AI-assisted) suggests low barriers to entry and low willingness to pay. Differentiation would have to come from verified precision, enterprise workflow, or support rather than mechanics.
- Download counts this small (single to low hundreds per week) are consistent with author and bot traffic; none shows organic adoption.

### Gaps
- I did not install or benchmark any package, so all accuracy claims (e.g. Relocator's 0.00% wrong-element, pw-self-heal's AUC 0.9993) are self-reported.
- Licences for packages without repos could not be fully inspected (e.g. the `@mydiyaai` LICENSE text).
- The npm search was keyword-based. Packages marketed under other terms ("resilient locators", "smart locators") may be missed.

---

## Q5. What open-source healing exists for Selenium, WebdriverIO, Cypress and Robot Framework that a Playwright founder should know?

### Takeaway
Healenium (Selenium/Appium; other languages and WebdriverIO through its proxy) remains the reference open-source runtime healer outside Playwright. Robot Framework has two active Apache-2.0 LLM-assisted healers, and one of them (`robotframework-heal`) already supports Robot's Playwright-based Browser library with a tiered "deterministic, then LLM, then full-DOM" design. Cypress's official answer, `cy.prompt`, is a Cypress Cloud (commercial) feature that heals via cache, then AI. WebdriverIO and Cypress community healers are negligible.

### Cited Findings
- **Healenium language/framework reach.** `healenium-web` is a Java Selenium wrapper; `healenium-proxy` is a Selenium remote proxy for non-Java clients. The org has example repos for .NET, Python, JavaScript, **WebdriverIO**, Ruby, Cucumber, Serenity, BrowserStack and Robot Framework, plus `healenium-appium` (39 stars). — [github.com/healenium](https://github.com/healenium); [healenium-proxy](https://github.com/healenium/healenium-proxy)
- **robotframework-heal** (manykarim) is "A Robot Framework listener for failure triage, self-healing and root-cause analysis of UI tests (Browser/Playwright, SeleniumLibrary and Appium)". `locator-drift` is handled in tiers: "deterministic candidates → LLM picks (verified live) → full-DOM fallback". `timing` and `viewport` are handled without an LLM, and `assertion-drift` is opt-in. Configuration uses `HEAL_MODEL`, `HEAL_BASE_URL` and `HEAL_API_KEY`. Stats: Apache-2.0, 27 stars, 2 contributors, v0.4.0 (2026-06-18), last push 2026-08-11, about 105 PyPI downloads/month. — [manykarim/robotframework-heal](https://github.com/manykarim/robotframework-heal); [PyPI](https://pypi.org/project/robotframework-heal/)
- **robotframework-selfhealing-agents** (MarketSquare) "repairs failing Robot Framework tests automatically using Large Language Models". It has "Runtime hooking keeps tests running after locator fixes", "Generates reports with healing steps, repaired files and diffs", supports Browser and Selenium, and uses an LLM multi-agent design (OpenAI, Azure, LiteLLM). Stats: Apache-2.0, 27 stars, v0.1.7 (2026-01-27), last push 2026-02-05, about 138 PyPI downloads/month. — [PyPI](https://pypi.org/project/robotframework-selfhealing-agents/); [MarketSquare repo](https://github.com/MarketSquare/robotframework-selfhealing-agents)
- **Cypress `cy.prompt`** was introduced in Cypress 15.4.0 and moved to beta in 15.13.0, which removed the `experimentalPromptCommand` flag. It "Requires Cypress Cloud account and/or valid record key" and runs on E2E tests only and on Chromium-based browsers only. — [docs.cypress.io/api/commands/prompt](https://docs.cypress.io/api/commands/prompt)
- Secondary sources (search snippets, not fetched in full) say `cy.prompt` self-heals by first trying cached selectors and then AI. They say the Command Log shows "Self Healed via Cache" / "Self Healed via AI", and that `cy.prompt` became a core Cypress Cloud feature in all plans from August 2026, with AI self-healing pausing on Free plans once the allocation is used. — [Cypress blog: cy.prompt joins Cypress Cloud](https://www.cypress.io/blog/cy-prompt-joins-cypress-cloud-as-a-core-feature); [Cypress AI test generation guide](https://docs.cypress.io/app/guides/ai-test-generation)
- Community Cypress and WebdriverIO packages:
  - [cypress-healing](https://www.npmjs.com/package/cypress-healing): 0.2.1, 2025-09, 1 download/wk.
  - [wdio-ai-locator-service](https://www.npmjs.com/package/wdio-ai-locator-service): 2.0.0, 2025-10-29, 14/wk; natural-language element location.
  - [self-healing-locators](https://www.npmjs.com/package/self-healing-locators): a WebdriverIO plugin using Google Gemini, 2025-04, 1/wk.

  — npm registry pages linked
- GitHub Selenium self-healing projects other than Healenium are single-author demos with 8 stars or fewer, e.g. [Sushilkumar1999/java-selenium-self-healing-framework](https://github.com/Sushilkumar1999/java-selenium-self-healing-framework) (8 stars). — GitHub search results

### Inferences
- robotframework-heal's failure taxonomy (locator-drift, timing, viewport, overlay, form-state, assertion-drift) and its tiered resolver match the blueprint's "failure-specific retry policy" (§10.4) closely. It is a useful reference design that already runs on Playwright, though via Robot Framework rather than TypeScript.
- The vendor pattern of "cache first, AI second, label the heal in the log" (Cypress `cy.prompt`, Stagehand) is converging into a standard. A Playwright product would be expected to match it, not differentiate on it.

### Gaps
- I did not read the full Cypress AI test generation guide; the self-healing details come from search snippets.
- The quality and accuracy of the Robot Framework healers is unmeasured.
- No official WebdriverIO healing feature was found. I did not check WebdriverIO's own docs exhaustively.

---

## Q6. Overall: how much of the proposed product (preflight scan + baseline reconciliation, same-run fixture healing with logical keys, deterministic-first and AI-last with bounded candidates, versioned registry, promotion modes) is already available free?

### Takeaway
**Each individual capability exists somewhere for free.** The packaging does not exist as one mature, maintained, TypeScript-native open-source product: all the free Playwright-native runtime healers are tiny 2026 single-maintainer projects, and Healenium's Playwright path is paid. The strongest free substitutes a team would actually use today are Playwright's own role/test-id locators with ARIA snapshots (prevention and baselines), the free Playwright Healer agent run with Claude Code, Copilot or Codex (patch and rerun), and Stagehand's cached `act()` for NL-style steps.

### Cited Findings

| Proposed component | Free / OSS coverage found | Maturity of best free option |
|---|---|---|
| Preflight DOM/accessibility scan + baseline reconciliation | Playwright ARIA snapshots and `.aria.yml` baselines, `ariaSnapshotJSON`, `boxes` ([docs](https://playwright.dev/docs/aria-snapshots), [release notes](https://github.com/microsoft/playwright/blob/main/docs/src/release-notes-js.md)); `@ia-qa/self-healing` `map → diff/run` against a baseline ([npm](https://www.npmjs.com/package/@ia-qa/self-healing)) | ARIA snapshots: mature and official, but not linked to locators. `@ia-qa`: 227 downloads/wk, 1 maintainer |
| Same-run runtime healing via wrapper/fixture | Relocator, pw-self-heal, playwright-locator-self-healing, locator-heal, healwright ([Q4 table](https://github.com/yurihypnosis/playwright-healer)); Stagehand `act()` selfHeal ([source](https://github.com/browserbase/stagehand/blob/main/packages/extension/services/actService.ts)); Healenium Pro (paid) ([AWS](https://aws.amazon.com/marketplace/pp/prodview-wlgy6tefkd2au)) | Locator-level: no mature option (best has 510 downloads/wk). NL-level: Stagehand is mature |
| Logical locator keys | Page-object field keys appear in ShantanuVr reports ([repo](https://github.com/ShantanuVr/playwright-self-healing-framework)); instruction/prompt keys in Stagehand and Midscene caches ([Midscene](https://midscenejs.com/caching), [Stagehand](https://docs.stagehand.dev/v3/best-practices/caching)); Healenium keys by locator + action + URL ([source](https://github.com/healenium/healenium-web/blob/master/src/main/java/com/epam/healenium/processor/GetReferenceElementsProcessor.java)) | Not offered as a first-class, selector-independent registry key in any free Playwright package found |
| Deterministic-first, AI-last, bounded candidates | Relocator (top candidates to LLM, cached); robotframework-heal (deterministic, then LLM picks, verified live) ([repo](https://github.com/manykarim/robotframework-heal)); Skyvern selector-then-AI ([README](https://github.com/Skyvern-AI/skyvern)); Stagehand cache-then-LLM | Pattern well established; mature only in NL-intent tools |
| Persistent versioned locator registry | Healenium backend (Postgres) ([compose](https://github.com/healenium/healenium/blob/master/docker-compose.yaml)); git-committable JSON fingerprints (Relocator, locator-heal); Midscene `.cache.yaml`; Stagehand `cacheDir` | Healenium is mature but Selenium-only for free. "Versioned" only via git |
| Report-only / approval / automatic promotion | locator-heal `heal`/`record-only`/`off`; Relocator `relocator-patch` diff then `--write`; `@mydiyaai` "offers to write the fix"; Healenium report plus a stale IDE plugin, with PRs only in Pro ([docs](https://healenium.io/docs/ai)); Playwright Healer edits directly and review happens in VCS ([agent](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/agents/playwright-test-healer.agent.md)) | Partial and immature; no free tool offers a policy-driven, three-mode promotion workflow |

### Inferences
- **Roughly:**
  - Prevention and baselines are about 100% covered free by Playwright.
  - Agentic patch-and-rerun is about 100% covered free by the Playwright Healer plus an LLM subscription the team likely already has.
  - Same-run locator healing is covered free only by immature hobby-scale packages.
  - Registry, logical keys and promotion governance are the least covered parts.

  The defensible gap is therefore governance, verified precision and enterprise readiness, not the healing mechanism itself.
- A free OSS core would face many look-alike competitors and could not stand on mechanics alone. Evidence from Q4 (dozens of 2026 clones) and Q3 (dormant 2024 AI libraries) suggests that maintenance burden and the lack of a moat are the main risks.

### Gaps
- No head-to-head benchmark of these free tools on a common breakage corpus was found. That is a possible founder opportunity, and a prerequisite for any precision-based differentiation claim.
- Enterprise adoption of Healenium Pro for Playwright (customer count, pricing beyond AWS hourly) is unknown.
