# Alternatives to Playwright Test Agents (Planner/Generator) for creating an initial E2E suite, as of 26 Oct 2026

Method note: research done 2026-10-26. GitHub stars, licences and release dates come from the GitHub REST API, pulled on 2026-10-26. npm versions come from the npm registry, also pulled 2026-10-26. The npm downloads API returned a stale window (2026-06-25 to 2026-07-01), so those download counts are approximate. They conflict with the 2026-10-12 to 10-18 figures in the earlier self-healing study. I read Playwright source files directly on GitHub (`main` branch): the selector generator, the MCP tab code, and the agent prompt files. Vendor pricing marked "prior notes" comes from `/Users/gaurav/TestautomationPOC/research_notes/Self healing Playwright feasibility study/commercial_competitors.md`, captured 2026-10-21. It is cited to the original URLs and was not re-fetched. Source labels: [OFFICIAL] means the project's own docs, repo or source code. [VENDOR] means a commercial vendor's own page, or a competitor's page about a rival. [PRACTITIONER] means an individual or team write-up. [MEDIA] means press, aggregators and review sites.

## Q1. Playwright codegen (recorder): locator quality today, what it cannot do, and how it compares with the agents

### Takeaway
Codegen's locator engine is deterministic and good. In the source, a test-id attribute ranks first, then role+name, placeholder, label, alt text, text and title, with CSS/nth as a last resort. In current Playwright, the MCP tools behind the official agents resolve elements through the same normalisation path. So the agents do not have better locators. What they add is exploration, planning and assertion selection. Codegen records only actions and three simple assertion types, in one flat file. It produces no structure, page objects, test data or plan. The one hands-on comparison I found (on Playwright 1.56) rated codegen better than the Generator agent for speed and locator stability.

### Cited Findings
- **Docs vs source on locator priority.**
  - [OFFICIAL] The docs say codegen "will look at your page and figure out the best locator, prioritizing role, text and test id locators". When several elements match, it "will improve the locator to make it resilient". The docs give no full ordering. — [Playwright codegen docs](https://playwright.dev/docs/codegen)
  - [OFFICIAL, source-verified] The real ordering is a cost table in `packages/injected/src/selectorGenerator.ts` (lower cost wins):

    | Strategy | Score |
    |---|---|
    | `kTestIdScore` (configured testIdAttribute) | 1 |
    | `kOtherTestIdScore` (other `data-testid`/`data-test-id`/`data-test`) | 2 |
    | `kIframeByAttributeScore` | 10 |
    | `kRoleWithNameScore` | 100 |
    | `kPlaceholderScore` | 120 |
    | `kLabelScore` | 140 |
    | `kAltTextScore` | 160 |
    | `kTextScore` | 180 |
    | `kTitleScore` | 200 |
    | `kTextScoreRegex` | 250 |
    | `kCSSIdScore` | 500 |
    | `kRoleWithoutNameScore` | 510 |
    | `kCSSInputTypeNameScore` | 520 |
    | `kCSSTagNameScore` | 530 |
    | `kNthScore` | 10000 |
    | `kCSSFallbackScore` | 10000000 |

    The code also handles a list of test-id attribute names (`splitTestIdAttributeNames`) and falls back to the three common `data-test*` attributes. — [selectorGenerator.ts](https://github.com/microsoft/playwright/blob/main/packages/injected/src/selectorGenerator.ts)
  - So test-id actually beats role in codegen, which the docs' wording obscures. Label ranks *below* role and placeholder. The only user-configurable part is the test-id attribute name; the rest of the order is hard-coded. — same source
- **Assertions.** [OFFICIAL] Codegen offers "'assert visibility'", "'assert text'" and "'assert value'". The codegen page does not mention ARIA-snapshot assertions. — [Playwright codegen docs](https://playwright.dev/docs/codegen)
- **Other features.** [OFFICIAL] Emulation options (viewport, device, colour scheme, geolocation, locale, timezone). `--save-storage`/`--load-storage` for auth state. `page.pause()` opens codegen controls inside a custom setup. — [Playwright codegen docs](https://playwright.dev/docs/codegen)
- **Stated limitations.** [OFFICIAL] The codegen viewport "is not responsive". Chrome 136+ default profiles cannot be automated. `--http-credentials` values end up in the generated code. — [Playwright codegen docs](https://playwright.dev/docs/codegen)
- **Recent codegen and locator changes.**
  - [OFFICIAL] 1.63 added `codegen --http-credentials`.
  - 1.59 added `locator.normalize()`, which moves locators toward test ids and aria roles, and `page.pickLocator()`.
  - 1.60 added `getByRole({ description })`.
  - 1.64 added `page.getByRef()` and `locator.within()`.

  — [Playwright release notes](https://playwright.dev/docs/release-notes)
- **The agents' locators come from the same normalisation path.** [OFFICIAL, source-verified] In the MCP/agent tool layer, an element ref from the snapshot is resolved with `this.page.getByRef(param.target)`, then `await locator.normalize()`. A raw selector is resolved using the configured `testIdAttribute || 'data-testid'`. — [tab.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright-core/src/tools/backend/tab.ts)
- **The official Generator prompt has no locator or assertion rules of its own.** [OFFICIAL, source-verified] It tells the model to execute each step live, read `generator_read_log`, and write one test per file with step comments. It must "Always use best practices from the log". Its assertion tools are limited to `browser_verify_element_visible`, `browser_verify_list_visible`, `browser_verify_text_visible` and `browser_verify_value`. Frontmatter defaults to `model: sonnet`. — [playwright-test-generator.agent.md](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/agents/playwright-test-generator.agent.md)
- **Hands-on comparison (Bondar Academy, 18 May 2026).** [PRACTITIONER] Setup: Playwright 1.56, Sonnet 4.5, VS Code Copilot, Conduit demo app.
  - Planner: 14 min 18 s to produce a plan of about 1,500 lines. The plan contained steps for article-creation fields it never visited, and missed a duplicate-title rule.
  - Generator: 15 min 40 s for 2 tests, and both failed. Assertions were weak, e.g. a meaningless `toMatchSnapshot('empty')`.
  - Verdict: the author found codegen faster with more stable locators. The healer fixed both tests in about 10 min.
  - The author also wrote that the generator, being limited to the accessibility tree, couldn't use `data-test-id`. This was on 1.56, before the 1.59 `normalize()` change, and probably no longer holds as stated.

  — [Bondar Academy review](https://bondaracademy.com/blog/playwright-ai-agents-review)
- [PRACTITIONER] Generated agent tests "often pick the first available selector, skip proper waits, and skip state checks". The healer reduces but does not remove that cleanup. — [AI Testing Intelligence (Substack)](https://aitestingintelligence.substack.com/p/playwright-just-released-planner)
- [PRACTITIONER] A passing generated test can still hold a weak assertion, and a healer patch can hide a regression. — [Testheon](https://testheon.com/playwright-test-agents/)

### Inferences
- For a "Setup" product, codegen's selector generator already does the hard part: unique, ranked, test-id-first locators. It is reachable programmatically through `locator.normalize()` and the MCP/CLI tools, so a product does not need to build its own locator engine. It only needs to post-filter when the customer's priority order differs, e.g. label above role.
- Codegen's limits are structural, not quality problems. They are all things an LLM layer can add on top of deterministic recording:
  - no exploration
  - no test plan
  - only 3 assertion types
  - no page objects, fixtures or test data
  - no de-duplication across tests
- The Bondar result is a single run on an older version (1.56; current is 1.64.1) with one model. Treat it as directional, not conclusive.

### Gaps
- No controlled benchmark compares codegen, the Generator agent and coding agents on the same app on locator stability over time.
- I did not verify whether the codegen recorder UI now offers an ARIA-snapshot assertion. The codegen doc page doesn't mention one; release notes 1.59–1.64 add ARIA APIs but no recorder-specific item was surfaced.
- The exact algorithm inside `locator.normalize()` was inferred from release notes and the call site, not read line by line.

## Q2. Playwright MCP / playwright-cli + general coding agents (Claude Code, Copilot, Cursor, Codex) without the official agent definitions

### Takeaway
The official "agents" are thin. They are Markdown prompts plus a subset of the same Playwright MCP tools any coding agent can use, so "official agents vs coding agent + MCP" is mostly a prompt and tool-subset difference. No benchmark shows either is better at test generation. Microsoft now pushes `playwright-cli` plus skills for coding agents, and the skill bundles a "plan / generate / heal" guide that mirrors the agents. Token savings from CLI over MCP are real but smaller than the early 4x claim. GitHub's Copilot coding agent ships with Playwright MCP enabled by default.

### Cited Findings
- **Installing the agent definitions.**
  - [OFFICIAL] `npx playwright init-agents --loop=<tool>`. The docs list `vscode`, `claude`, `codex`, `opencode`; Cursor and Copilot CLI have no dedicated loop.
  - Agent definitions are "collections of instructions and MCP tools" and must be regenerated when Playwright updates.
  - The Generator "verifies selectors and assertions live as it performs the scenarios". Tests may have initial errors for the healer to fix.
  - Requires VS Code 1.105 or later for the VS Code loop.

  — [Playwright Test Agents docs](https://playwright.dev/docs/test-agents)
- **The Planner has no safety deny-list.** [OFFICIAL, source-verified] The Planner prompt has tools including `browser_run_code_unsafe`, `browser_evaluate`, `browser_file_upload`, network inspection and `planner_save_plan`. It instructs "Thoroughly explore the interface" and asks for "Happy path… Edge cases… Error handling". It contains no deny-list of destructive actions. — [playwright-test-planner.agent.md](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/agents/playwright-test-planner.agent.md)
- **Release timeline.** [OFFICIAL] Agents arrived in 1.56. 1.59 added `test --debug=cli`, `npx playwright trace` for agents, and `browser.bind()` to share a browser with playwright-cli/MCP. 1.62 bundled the MCP server and CLI (`npx playwright mcp`, `npx playwright cli`). 1.64 enabled WebMCP by default in MCP. — [Playwright release notes](https://playwright.dev/docs/release-notes)
- **playwright-cli.**
  - [OFFICIAL] It describes itself as "CLI for common Playwright actions. Record and generate Playwright code, inspect selectors and take screenshots."
  - Its README claims "Token-efficient. Does not force page data into LLM."
  - Skills install via `playwright-cli install --skills`; "Claude Code, GitHub Copilot and others will use the locally installed skills".
  - Commands include `recording-start`/`recording-stop` (prints Playwright code) and `generate-locator <ref>`. The skill includes a "Test generation (plan / generate / heal)" reference.
  - MCP is positioned for "specialized agentic loops" that need persistent state.

  — [microsoft/playwright-cli](https://github.com/microsoft/playwright-cli)
- [OFFICIAL] `npx playwright init-skills` installs `playwright-cli`, `playwright-component-testing` and `playwright-trace` skills. — prior notes citing [program.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/program.ts) and [installSkills.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright-core/src/tools/utils/installSkills.ts)
- **Maturity (GitHub API, 2026-10-26).** [OFFICIAL] All Apache-2.0.

  | Repo | Stars | Latest release |
  |---|---|---|
  | microsoft/playwright | 98,572 | v1.64.1 (2026-10-14) |
  | microsoft/playwright-mcp | 38,664 | v0.0.83 (2026-09-28) |
  | microsoft/playwright-cli | 14,647 | v0.1.22 (2026-09-28) |

  The npm registry has `@playwright/cli` 0.1.22 and `@playwright/mcp` 0.0.83. Both are still 0.x, so their tool APIs are not stability-guaranteed. — [GitHub playwright](https://github.com/microsoft/playwright); [GitHub playwright-mcp](https://github.com/microsoft/playwright-mcp); [GitHub playwright-cli](https://github.com/microsoft/playwright-cli)
- [OFFICIAL] "The GitHub MCP server and Playwright MCP server are enabled by default" for the Copilot coding agent. The page also warns that Copilot can use configured MCP tools without asking for approval. — [GitHub Docs: extend coding agent with MCP](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/coding-agent/extend-coding-agent-with-mcp)
- **Token cost, CLI vs MCP (measured 2026-10-02).** [PRACTITIONER/VENDOR] Counted with the o200k tokenizer:
  - Playwright MCP adds about 4,413 tokens of tool schema to every request; CLI + skill adds about 22 until used, then 3,688.
  - A Hacker News page snapshot cost 12,301 tokens via MCP and 12,302 via CLI, so snapshots are effectively identical.
  - Conclusion: the difference is fixed schema overhead.
  - Caution: this octomind.run is Muvon's open-source agent runtime, not the defunct Octomind testing company.

  — [octomind.run blog](https://octomind.run/blog/playwright-mcp-vs-cli); [octomind.run home](https://octomind.run/)
- **Disputed token claims.** [MEDIA, secondary] Aggregated claims, not verified at source:
  - An early Playwright-team figure: about 114k tokens (MCP) vs about 27k (CLI) per task.
  - A July 2026 re-test said the gap "has essentially closed".
  - A reported Slack Engineering case had CLI using *more* tokens on a long flow (about 6M vs 3.8M).

  — [Better Stack](https://betterstack.com/community/guides/ai/playwright-cli-vs-mcp-browser/); [bug0](https://bug0.com/blog/playwright-cli-vs-playwright-mcp-ai-browser-testing-2026); [dev.to](https://dev.to/aswani25/playwright-cli-vs-playwright-mcp-which-should-you-use-with-claude-code-1olh)
- **How practitioners use coding agents with MCP.** [PRACTITIONER] Most guides describe the same workflow: an agent explores with MCP, writes a spec, and the spec is committed and run with `playwright test`. Common failure modes are invented selectors (e.g. class names), hard-coded waits and non-retrying assertions. Typical rules files impose a locator order and require a justification comment for CSS fallbacks. — [testomat.io](https://testomat.io/blog/playwright-mcp-claude-code/); [Currents](https://currents.dev/posts/claude-code-playwright-mcp-fix-tests-that-fail-in-ci); [codersera](https://codersera.com/blog/generate-playwright-tests-claude-code-cursor-2026/); [mcpmarket "Playwright E2E Rules" skill](https://mcpmarket.com/tools/skills/playwright-e2e-testing-rules)
- **Hybrid "explore with AI, convert to plain Playwright" (Microsoft ISE, 13 Nov 2025).** [PRACTITIONER]
  - The team wrote and validated tests in Stagehand, then had GitHub Copilot convert the Stagehand logs and XPaths to Playwright.
  - The converted code was "approximately 85% correct and required only minor changes".
  - Prompts to get semantic locators instead of XPath "did not produce accurate results".
  - They recommend refactoring the XPaths, and note that per-run LLM execution "can be expensive because of token consumption".

  — [Microsoft ISE Dev Blog](https://devblogs.microsoft.com/ise/app-modernization-llm-driven-ui-tests-hve/)
- **Benchmarks (proxies only).**
  - [MEDIA/academic] WebTestBench (arXiv 2603.25226, 26 Mar 2026) evaluates computer-use agents on checklist generation plus defect detection over 100 apps. The abstract cites "insufficient test completeness, detection bottlenecks, and long-horizon interaction unreliability". The "all models below 30% F1" figure comes from search snippets; the abstract page I fetched did not show it. — [arXiv 2603.25226](https://arxiv.org/abs/2603.25226)
  - [VENDOR] A mid-2026 browser-agent benchmark (execution, not authoring) reported harder-plan pass rates of 92% (Claude Fable 5), 74% (Opus 4.8) and 66% (GPT-5.5). Seen via search summary only. — [test-lab.ai](https://www.test-lab.ai/blog/browser-agent-benchmark-2026)

### Inferences
- Since the agent definitions are editable Markdown over public MCP tools, a startup gets nearly identical capability by writing its own prompts and orchestration over `@playwright/mcp` or `playwright-cli`. It also gains model choice: the default frontmatter is `model: sonnet`, but MCP/CLI are model-agnostic.
- "Official agents vs DIY" is unlikely to be the quality lever. The levers are the prompt rules, the tool allow-list, verification loops (rerun, assert-present) and the seed test.
- The 0.x versioning of MCP/CLI, the 1.56→1.64 tool churn (debug-cli, bind, WebMCP, getByRef) and the docs' instruction to regenerate agents on every update all point to real API churn. A product should pin Playwright versions and wrap the tool layer.
- A Copilot coding agent with default Playwright MCP is a free, already-installed competitor for any "Setup mode" sold to GitHub-centric teams.

### Gaps
- I found no head-to-head study of Claude Code / Copilot / Cursor / Codex with raw MCP against the official Planner/Generator on test-generation quality, flakiness or cost.
- I did not verify Cursor- or Codex-specific test-generation write-ups in depth.
- The primary sources for the 114k-vs-27k and Slack token figures were not fetched.

## Q3. Other open-source options to build on (browser-use, Stagehand, Midscene, Shortest, ZeroStep/auto-playwright, Skyvern, etc.)

### Takeaway
None of the AI-browser frameworks emits clean, maintainable `@playwright/test` code as its primary output. They are designed to run AI at test time, sometimes with cached replay. Stagehand and Midscene (MIT, TypeScript, very active) and Skyvern (AGPL-3.0, Python) are the mature ones. Shortest, auto-playwright, ZeroStep and Magnitude are dormant or abandoned. For generating standard Playwright code, the best open-source base is Playwright itself: codegen, MCP, CLI and agents, all Apache-2.0. The other frameworks are better seen as runtime competitors or exploration engines.

### Cited Findings

| Project | Lang / licence | Stars (2026-10-26) | Latest release | Output model | Status |
|---|---|---|---|---|---|
| Playwright codegen / MCP / CLI / agents | TS / Apache-2.0 | 98,572 / 38,664 / 14,647 | v1.64.1 (2026-10-14); mcp 0.0.83; cli 0.1.22 | Standard Playwright code | Active ([GitHub](https://github.com/microsoft/playwright)) |
| Stagehand (Browserbase) | TS (+Py, Go) / MIT | 25,829 | npm 4.3.0 (2026-10-20) | Runtime `act/observe/extract`, cached replay | Active ([GitHub](https://github.com/browserbase/stagehand)) |
| Midscene.js (ByteDance web-infra) | TS / MIT | 15,403 | v1.17.1 (2026-10-26) | Runtime vision AI calls inside Playwright (`aiAct`, `aiAssert`), XPath cache | Active ([GitHub](https://github.com/web-infra-dev/midscene)) |
| browser-use | Python / MIT | 119,212 | 0.13.13 (2026-10-15) | Autonomous agent, CDP-based | Active ([GitHub](https://github.com/browser-use/browser-use)) |
| browser-use workflow-use | Python / **AGPL-3.0** | 4,234 | pushed 2026-10-24 | Deterministic "workflows (RPA 2.0)" | Active ([GitHub](https://github.com/browser-use/workflow-use)) |
| Skyvern | Python / **AGPL-3.0** | 23,282 | v1.0.56 (2026-10-14) | Agent runs plus generated cached code (`run_with="code"`) | Active ([GitHub](https://github.com/Skyvern-AI/skyvern)) |
| Magnitude (magnitude-test) | TS / Apache-2.0 | 4,136 | 0.3.13 (2026-02-08), last push same day | NL test runner | Stalled ([GitHub](https://github.com/magnitudedev/browser-agent)) |
| Shortest (Antiwork) | TS / MIT | 5,698 | v0.4.9 (2025-04-01), last push 2026-08-06 | NL tests on Playwright via Anthropic | Dormant ([GitHub](https://github.com/antiwork/shortest)) |
| auto-playwright | TS / MIT | 848 | v1.16.1 (2025-05-01), last push 2025-07-08 | `auto("…", {page,test})` at runtime | Stale ([GitHub](https://github.com/lucgagan/auto-playwright)) |
| ZeroStep | TS / MIT client, hosted backend | repo 404 | npm 0.1.5 (2023-12-08) | `ai()` calls to hosted service | Abandoned (prior notes; [npm](https://www.npmjs.com/package/@zerostep/playwright)) |
| Testsigma Community Edition | Java / Apache-2.0 | 1,228 | pushed 2026-08-05 | Proprietary NLP test platform | Slowing ([GitHub](https://github.com/testsigmahq/testsigma)) |

- **Stagehand.**
  - [OFFICIAL] It is now on v4, with docs under `/v4/` and Python and Go SDKs.
  - It offers `act`, `observe` and `extract`, which "refresh how an action happens when the site changes". With `cache: true`, "identical calls come back from Browserbase, no tokens spent".
  - The README mentions no deterministic Playwright code export, and the underlying driver layer is not stated.
  - Licence is MIT; "Stagehand" is a Browserbase trademark.

  — [Stagehand README](https://github.com/browserbase/stagehand)
  - [MEDIA] One secondary source says v4 removed `agent()` in favour of code mode or tool calling. — [search summary of nxcode/qtrl comparisons](https://www.nxcode.io/resources/news/stagehand-vs-browser-use-vs-playwright-ai-browser-automation-2026); not verified against the changelog.
- **Midscene.**
  - [OFFICIAL] Tests are written as code with `PlaywrightAgent` AI calls such as `aiAct`, `aiWaitFor` and `aiAssert`. The Chrome extension is a playground, not a code recorder.
  - Midscene "locates elements by their appearance and position", so it needs a vision model.

  — [Midscene Playwright integration](https://midscenejs.com/integrate-with-playwright); [Midscene README](https://github.com/web-infra-dev/midscene)
  - [MEDIA] A Medium post claims Midscene's MCP can generate Playwright examples from recordings. It is unverified and has no official doc. — [Medium](https://scriptedalchemy.medium.com/midscene-js-machine-vision-computer-use-571ec3831304)
- **Skyvern.**
  - [OFFICIAL] After a successful `run_with="agent"` run, Skyvern records the actions as generated code, and later runs can use `run_with="code"` without the LLM. On failure it falls back to the agent and regenerates. Agents cache per block, and branches accumulate across runs.
  - [VENDOR claim] Cached runs are "3–5× faster, up to 70% cheaper". Older Skyvern and third-party pages contradict whether caching exists.

  — [Skyvern code caching docs](https://www.skyvern.com/docs/developers/features/code-caching)
- **browser-use.** [OFFICIAL] It is CDP-based (`cdp-use`), not a Playwright plugin. — prior notes citing [pyproject.toml](https://github.com/browser-use/browser-use/blob/main/pyproject.toml)
- **The 2024-era "AI for Playwright" libraries went dormant.** [OFFICIAL repo data] ZeroStep, auto-playwright, Shortest and LaVague (see table dates). — [Shortest](https://github.com/antiwork/shortest); [auto-playwright](https://github.com/lucgagan/auto-playwright); [LaVague](https://github.com/lavague-ai/LaVague); [@zerostep/playwright](https://www.npmjs.com/package/@zerostep/playwright). LaVague status is from the prior self-healing study and was not re-checked.
- **Microsoft's other tools.** [OFFICIAL]
  - The Playwright VS Code extension (Apache-2.0, 492 stars, v1.1.20 on 2026-10-16) offers recording and locator picking.
  - The core API added `page.pickLocator()` (1.59), ARIA snapshot JSON with `boxes` "useful for AI consumption" (1.60/1.63), `getByRef()` (1.64) and WebMCP (1.64).

  — [playwright-vscode](https://github.com/microsoft/playwright-vscode); [release notes](https://playwright.dev/docs/release-notes)

### Inferences
- **For a "Setup mode" whose deliverable is maintainable, customer-owned Playwright code**, building directly on Playwright's Apache-2.0 tooling has the lowest licence and lock-in risk:
  - selector generator via `normalize()`
  - MCP/CLI tools
  - ARIA snapshot JSON for fingerprints
  - `--repeat-each` for stability runs
- Stagehand, Midscene and Skyvern are better framed as:
  - **competitors** for "AI at test time" buyers;
  - **exploration engines** whose traces are then converted, as in the ISE pattern, at about 85% correct before cleanup.
- AGPL-3.0 on Skyvern and workflow-use is a real constraint for a SaaS that would modify and host them. Stagehand's best caching is server-side on Browserbase, a soft vendor tie.
- The dormancy of five once-hyped libraries is a market signal: thin "AI wrapper on Playwright" layers are easily displaced by first-party Playwright features.

### Gaps
- I found no maintained "testing-library-style" automatic test generator. Searches surfaced none, so it is not covered here.
- Whether Stagehand v4 still accepts a raw Playwright `Page` was not verified.
- Skyvern's generated code format (Playwright Python? its own SDK?) was not inspected.
- Midscene has no confirmed code-export feature.

## Q4. Commercial AI test generators: code ownership vs proprietary runtime, pricing, claimed success rates, independent evidence

### Takeaway
The market splits three ways:
1. **Vendors that deliver standard Playwright code in your repo:** QA Wolf, Checksum, KaneAI export, and Autify Aximo "Script Generation". Stably also delivers repo code, but with an SDK dependency.
2. **Vendors with a proprietary format but a lossy Playwright export:** mabl, Testim.
3. **Proprietary-runtime platforms with no Playwright export:**
   - Momentic: YAML in repo, Enterprise-only eject.
   - Applitools Autonomous.
   - BrowserStack Low-Code: exports only `.side` and Nightwatch.
   - Katalon.
   - Testsigma.

Octomind, the most Playwright-native generator, is confirmed shut down. No vendor publishes an independently verified generation success rate, and independent hands-on comparisons are essentially absent.

### Cited Findings

**Code ownership / runtime matrix** (pricing from prior notes, captured 2026-10-21, unless noted):

| Vendor | Creation approach | Output and ownership | Pricing signal | Vendor claims (unverified) |
|---|---|---|---|---|
| **QA Wolf** | "Mapping AI" explores and builds a coverage map. An automation agent writes tests from plain-language flows. Humans review failures within 24 h | "standard code that your team owns and can modify" (Playwright/Appium); exportable | $1/web run, $2 mobile; managed tiers quoted | Coverage timeline given 3 different ways on its own pages (weeks / <4 months / 3–4 months) |
| **Checksum** | Agent proposes key flows from app (and source), then plans, implements, reviews and verifies Playwright tests, then opens a PR | Playwright in your repo via PR; run via Checksum CLI, CI or REST API. A public `checksum-ai-runtime` repo exists (1 star, no licence asserted) | Per maintained workflow; no per-seat or per-run fees; no $ figures | "~70% of failures auto-resolved"; "50–200 tests per PR" |
| **Stably** | Agent writes Playwright code inside your project and fixtures; also NL to plan to tests | Repo Playwright files, but swaps `@playwright/test` for `@stablyai/playwright-test` and uses `aiAssert()` (soft lock-in) | $0.0005 cached action; $0.01 AI action; $0.005 AI assertion | "99.7% assertion accuracy" (press release) |
| **Momentic** | NL/AI-authored steps | `*.test.yaml` in your repo; "Momentic ships no exporter". AI steps "do not" map to Playwright. Enterprise-only "one-time eject to open-source Playwright at contract termination". Chromium-family only | Free (2,000 credits); $125/mo PAYG | >95% step-cache hit rate |
| **TestMu AI KaneAI** (ex-LambdaTest) | NL authoring agent; Kane CLI with Test.md | Export to Playwright (JS/Python), Selenium, Cypress, Appium (`--code-export`); exported file can round-trip | KaneAI $17/$89/$179 per month (annual) | — |
| **Autify Aximo** | Credit-metered AI agent; "Script Generation" via MCP lets your coding agent write Playwright, Selenium or Cypress that "is yours to keep" (Team+) | Your code via your agent | Core $99/mo; Team $450/mo (annual) | — |
| **mabl** | Proprietary low-code with agentic creation | `mabl tests export … --format playwright` for user-created tests. Some step types unsupported; mabl-generated tests (crawler, visual smoke) not exportable | Unpublished; third-party est. ~$499/mo entry | "up to 95%" less maintenance |
| **Testim (Tricentis)** | Proprietary recorder/AI; Tricentis "Agentic Test Creation" (Feb 2026) targets qTest/Tosca | Per-test "export as code for Playwright" (since Sept 2024); "may require some additional manual adjustments… Some of the steps may not be supported" | Sales-quoted | — |
| **Katalon** | StudioAssist (OpenAI GPT) generates code from comment prompts; TrueTest generates tests from user sessions | Katalon Studio (proprietary); TrueTest export exists but format unspecified; no Playwright export found | Pro $1,000/seat/yr | — |
| **Applitools Autonomous** | Plain-English, recorded or auto-generated steps executed by its "Deterministic Language Model" | No Playwright export found | Unpublished; third-party estimates conflict | — |
| **BrowserStack** | Low-Code Authoring Agent (NL to low-code tests) and Test Case Generator Agent (requirements to cases) | Export only as `.side` (Selenium IDE) or Nightwatch.js, Pro plan only; secrets and AI-data steps not exported | Automate $59–$225 per parallel per month | "up to 10x faster" authoring |
| **Testsigma** | NLP test authoring (Apache-2.0 Community Edition repo plus SaaS) | Proprietary; Playwright export not found | Unpublished | — |
| **Octomind** | Was: AI agent generating standard Playwright tests | **DEFUNCT** | Was $89 / $589 per month | — |

Sources for the rows:
- **QA Wolf:** [VENDOR] [QA Wolf docs](https://docs.qawolf.com/qawolf/Welcome-to-QA-Wolf); [QA Wolf Automation AI](https://www.qawolf.com/automation-ai); [QA Wolf pricing](https://www.qawolf.com/pricing). [MEDIA/competitor] [Botgauge](https://www.botgauge.com/blog/qa-wolf); [Ranger](https://www.ranger.net/post/ranger-vs-qa-wolf)
- **Checksum:** [VENDOR] [Checksum docs](https://checksum.ai/docs/); [Checksum](https://checksum.ai). [OFFICIAL] [GitHub API](https://github.com/checksum-ai/checksum-ai-runtime)
- **Stably:** [VENDOR] [Stably Playwright](https://www.stably.ai/playwright); [SDK setup](https://docs.stably.ai/getting-started/sdk-setup-guide); [Create tests with Cursor/Claude](https://docs.stably.ai/stably-sdk/create-tests-with-cursor-claude); [pricing](https://stably.ai/pricing). [MEDIA] [Villpress](https://villpress.com/stably-ai-launches-ai-agent-to-automate-and-self-heal-playwright-tests-transforming-software-qa/)
- **Momentic:** [VENDOR] [Momentic test portability](https://momentic.ai/docs/get-started/test-portability); [Momentic vs Playwright](https://momentic.ai/docs/comparisons/playwright); [pricing](https://momentic.ai/pricing); [cache blog](https://momentic.ai/blog/teaching-browser-agents-user-intent). [MEDIA/competitor] [bug0 review](https://bug0.com/knowledge-base/momentic-review)
- **KaneAI:** [VENDOR] [KaneAI](https://www.testmuai.com/kane-ai/); [Test.md blog](https://www.testmuai.com/blog/introducing-test-md/); [TestMu pricing](https://www.testmuai.com/pricing/)
- **Autify:** [VENDOR] [Autify pricing](https://autify.com/pricing)
- **mabl:** [OFFICIAL vendor docs] [mabl CLI export](https://help.mabl.com/hc/en-us/articles/19084077703444-Exporting-tests-from-the-CLI). [MEDIA] [Autonoma estimate](https://getautonoma.com/blog/mabl-pricing). [VENDOR] [mabl auto-healing](https://www.mabl.com/auto-healing)
- **Testim:** [VENDOR] [Tricentis docs](https://docs.tricentis.com/testim/content/administration/exporting-a-testim-test-as-code-for-playwright.htm); [Testim changelog](https://help.testim.io/changelog/exporting-a-testim-test-as-code-for-playwright); [Tricentis ShiftSync](https://shiftsync.tricentis.com/product-updates/the-future-of-agentic-ai-driven-testing-2609)
- **Katalon:** [VENDOR] [Katalon StudioAssist docs](https://docs.katalon.com/katalon-studio/create-test-cases/studioassist-in-katalon-studio); [TrueTest](https://katalon.com/truetest); [pricing](https://katalon.com/pricing)
- **Applitools:** [VENDOR] [Applitools create](https://applitools.com/platform/create/); [AI test creation blog](https://applitools.com/blog/creating-automated-tests-with-ai/)
- **BrowserStack:** [VENDOR] [BrowserStack export docs](https://www.browserstack.com/docs/low-code-automation/advanced-use-cases/export-tests); [AI agents launch](https://www.browserstack.com/blog/browserstack-launches-ai-agents-to-transform-testing-at-scale/); [pricing](https://www.browserstack.com/pricing?product=automate)
- **Testsigma:** [OFFICIAL] [GitHub](https://github.com/testsigmahq/testsigma). [VENDOR] [pricing](https://testsigma.com/pricing)
- **Octomind:** [MEDIA] [rywalker](https://rywalker.com/research/octomind)

- **Octomind shutdown, confirmed.**
  - A farewell letter dated 23 Apr 2026 said the service would end at the end of May 2026 and the company would close at the end of June 2026, saying "we didn't find the market validation we needed". — [rywalker](https://rywalker.com/research/octomind); [Reticle](https://www.reticle.sh/alternative-to-octomind)
  - [OFFICIAL/own check] On 2026-10-26 both `octomind.dev` and `www.octomind.dev` failed DNS resolution (curl exit 6). The npm package `@octomind/octomind` was last modified 2026-02-03 (v4.7.0) and is not marked deprecated. — own check via [npm registry](https://registry.npmjs.org/@octomind/octomind)
  - **Name collision:** `octomind.run` is a live, unrelated Apache-2.0 "AI coding agent runtime … Built by Muvon". It is not a relaunch of the testing product. — [octomind.run](https://octomind.run/); [Muvon release round](https://muvon.io/blog/release-round-may-2026)
- **Other 2025–2026 churn (prior notes).** Tusk sunset 10 Jun 2026; DogQ winding down from 1 Sep 2026; Sauce Labs Low Code end of life 1 Sep 2025; Operative/web-eval-agent archived 27 Jun 2026; LambdaTest rebranded to TestMu AI. — [AI QA Directory shutdown list](https://aiqadirectory.com/blog/ai-testing-tools-shut-down/)
- **Conflicting third-party claims.** [MEDIA] One competitor claims Momentic "does not use Playwright under the hood and tests cannot be exported", while another calls its git-stored YAML the most dev-native option. One source estimates QA Wolf at about $8K/mo for 200 tests, another at about $96K/yr for 200 tests. A 2026 qaskills comparison wrongly says mabl cannot export to Playwright, which conflicts with mabl's docs. — [qa.tech](https://qa.tech/blog/the-13-best-ai-testing-tools-in-2026); [dupple](https://dupple.com/learn/best-ai-testing-tools); [qaskills](https://qaskills.sh/blog/mabl-vs-playwright-comparison-2026)

### Inferences
- **Direct "Setup mode" competitors** for a startup selling "customer-owned Playwright code" are QA Wolf (with services), Checksum (PR-delivered agents), KaneAI export, Autify's MCP script generation, and the free Playwright agents with Copilot, Claude or Codex.
- **Vendors defending proprietary runtimes:** Momentic, Applitools, BrowserStack Low-Code, Katalon and Testsigma treat lock-in as a feature, through AI steps at runtime and caches.
- Octomind's failure is directly relevant. It was the closest analogue to a code-native generator and still found no market validation. A pure "generate Playwright tests" product competes with free first-party tooling, so differentiation must come from verifiable quality (stability proof, assertion rules) and governance, not generation itself.
- Exports from proprietary platforms (mabl, Testim, KaneAI) are per-test and lossy wherever AI steps are involved. Lossiness is the norm, so "clean ownership from day one" is a credible selling point.

### Gaps
- **No independent, like-for-like measurement** of generation success rate exists for any vendor. All figures above are vendor claims or conflicting third-party estimates. A Medium article that reportedly compares Playwright agents with AI-native platforms (Valentijn van Wynsberghe) returned HTTP 403 and could not be read.
- Whether Checksum's generated tests depend on a proprietary runtime package at run time (vs vanilla `@playwright/test`) was not confirmed.
- Applitools Autonomous and Testsigma storage and export formats were not documented in the sources found.
- Katalon TrueTest's export format is unspecified.
- Dollar pricing for Checksum, mabl, Testim, Applitools and Testsigma is unpublished.

## Q5. Which approach gives the most control for our own rules, and what are the risks of building on each?

### Takeaway
The most control comes from **owning the orchestration loop over Playwright's own Apache-2.0 primitives**, rather than using the stock agent prompts, a third-party AI framework or a vendor platform:
- `@playwright/mcp` or `playwright-cli` tools, or the Playwright library directly
- `locator.normalize()` and the selector generator
- ARIA snapshot JSON
- `--repeat-each`
- lint rules

Every rule on the wish-list can be enforced deterministically outside the LLM. The main risks are churn in the 0.x MCP/CLI tool layer, model cost and variance, and free first-party substitutes (Playwright agents, Copilot with default MCP). Licensing risk is low for Playwright, Stagehand and Midscene, but material for AGPL Skyvern and workflow-use.

### Cited Findings
- **Locator priority order.**
  - Codegen and the MCP use a fixed cost table; only the test-id attribute name or names are configurable. — [selectorGenerator.ts](https://github.com/microsoft/playwright/blob/main/packages/injected/src/selectorGenerator.ts); [tab.ts](https://github.com/microsoft/playwright/blob/main/packages/playwright-core/src/tools/backend/tab.ts)
  - To impose a different order (e.g. test-id, then role, then label, then text), a product must re-rank or override the output. Options: post-process the generated locator, or call `getByRole`/`getByLabel` candidates itself and verify uniqueness.
  - The stock Generator prompt contains no locator rules at all ("Always use best practices from the log"), so prompt-level rules are additive and unenforced. — [generator agent](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/agents/playwright-test-generator.agent.md)
- **Deny-list of dangerous actions during exploration.**
  - The stock Planner can call `browser_run_code_unsafe` and `browser_evaluate`, and is told to explore error and edge cases, with no destructive-action guard. — [planner agent](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/agents/playwright-test-planner.agent.md)
  - The Copilot coding agent can use MCP tools "without asking for approval". — [GitHub Docs](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/coding-agent/extend-coding-agent-with-mcp)
  - A deny-list therefore has to live in our own tool wrapper or orchestrator: intercept click/type/navigate targets by role, name or URL before execution, and/or restrict the tool allow-list.
- **5-run stability proof.**
  - Playwright Test supports `--repeat-each` and `--retries` on the CLI. — [Playwright CLI docs](https://playwright.dev/docs/test-cli)
  - Practitioner tooling already reruns tests in repeated, isolated and random orders to flag flakes. — [xsignon-secure/E2E](https://github.com/xsignon-secure/E2E); [Currents](https://currents.dev/posts/claude-code-playwright-mcp-fix-tests-that-fail-in-ci)
  - None of the official agents or vendors documents a "must pass N consecutive runs before acceptance" gate.
- **Assertion-present rule.**
  - Bondar's generated tests had meaningless assertions. — [Bondar](https://bondaracademy.com/blog/playwright-ai-agents-review)
  - The Generator's assertion vocabulary is four `browser_verify_*` tools. — [generator agent](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/agents/playwright-test-generator.agent.md)
  - Enforcement can be static: an AST or lint check, e.g. the community `eslint-plugin-playwright` `expect-expect` rule. — [eslint-plugin-playwright](https://github.com/playwright-community/eslint-plugin-playwright)
- **Saving element fingerprints.**
  - Playwright 1.63 added `locator.ariaSnapshotJSON()`/`page.ariaSnapshotJSON()` with `boxes`. 1.64 added `getByRef()` for refs from `'ai'`-mode snapshots. — [release notes](https://playwright.dev/docs/release-notes)
  - Stagehand (server-side Browserbase cache), Midscene (`./midscene_run/cache/*.cache.yaml`, XPath) and Skyvern (cached generated code) store their own caches. These are keyed by NL instruction, not by our locator keys. — prior notes citing [Midscene caching](https://midscenejs.com/caching), [Stagehand caching](https://docs.stagehand.dev/v3/best-practices/caching); [Skyvern code caching](https://www.skyvern.com/docs/developers/features/code-caching)
- **Model cost and latency evidence.**
  - Planner took about 14 min and Generator about 16 min for 2 tests (Sonnet 4.5, 1.56). — [Bondar](https://bondaracademy.com/blog/playwright-ai-agents-review)
  - MCP adds about 4.4k tokens of schema per request; a full page snapshot is about 12.3k tokens. — [octomind.run (Muvon)](https://octomind.run/blog/playwright-mcp-vs-cli)
  - Per-run LLM execution "can be expensive", while converted Playwright tests need no LLM calls. — [Microsoft ISE](https://devblogs.microsoft.com/ise/app-modernization-llm-driven-ui-tests-hve/)

**Build-on options, scored for control and risk:**

| Base | Control over our 5 rules | Licence | API churn risk | AI-vendor dependence | Main risk |
|---|---|---|---|---|---|
| Own orchestrator over Playwright library + `@playwright/mcp`/`playwright-cli` | **Highest**. All rules enforceable outside the LLM | Apache-2.0 | Medium–high (MCP/CLI are 0.x; tool set changed every minor 1.56→1.64) | Low (model-agnostic) | Free first-party substitutes; must keep up with Playwright monthly releases |
| Stock Playwright agents (`init-agents`) with custom prompt edits | Medium. Prompts editable, but rules only advisory; tool allow-list editable; must re-apply edits after each regenerate | Apache-2.0 | High (docs: regenerate on each Playwright update) | Low–medium (default `model: sonnet`; loops for VS Code/Claude/Codex/OpenCode) | Little differentiation; edits overwritten on regenerate |
| Coding-agent host (Claude Code / Copilot / Cursor / Codex) + skills or rules | Medium. Rules in skills/CLAUDE.md are advisory unless backed by hooks/CI checks | Hosts proprietary; Playwright pieces Apache-2.0 | Medium | **High** (tied to one agent vendor's product and pricing) | Customer may already have the same thing for free |
| Stagehand / Midscene | Low–medium for code output (runtime AI, NL-keyed caches) | MIT | Medium (Stagehand v3 to v4 changes; trademark held by Browserbase) | Medium (Stagehand server cache on Browserbase; Midscene needs a vision model) | Output isn't plain `@playwright/test`; conversion step needed |
| Skyvern / browser-use workflow-use | Low for Playwright-code output | **AGPL-3.0** | Medium | Medium | Copyleft obligations for a hosted product; Python |
| Commercial platform API (e.g. KaneAI export, Checksum) | Low (their rules, their runtime/CLI) | Proprietary | Vendor-controlled | High | Lock-in, vendor shutdown (cf. Octomind) |

### Inferences
- The defensible design is "LLM proposes, deterministic gates dispose": deny-list in the tool proxy, locator re-ranker, assertion lint, N-run `--repeat-each` gate, and fingerprint capture via ARIA snapshot JSON. The free agents and coding agents do none of these as enforced gates today, which is the main control gap a startup can exploit.
- Biggest risk to mitigate: Playwright's AI tool layer is first-party, free and moving monthly. A product should pin versions and depend on the stable core API (`normalize`, `ariaSnapshotJSON`, `--repeat-each`) rather than on agent prompt files or MCP tool names.
- Avoid single-model dependence by keeping prompts and tool schemas model-neutral: MCP and CLI work with any agent, and the stock agents merely default to Sonnet.

### Gaps
- I did not verify which Playwright MCP CLI flags exist today for origin allow/block-listing or capability restriction (e.g. `--allowed-origins`, `--blocked-origins`, `--caps`). These would partly cover a deny-list natively.
- No source quantifies the per-test LLM cost of generating a suite with the stock agents versus a custom orchestrator.
- The `--repeat-each` and `eslint-plugin-playwright` `expect-expect` references are to long-standing docs and repos that were not re-fetched in this session.
