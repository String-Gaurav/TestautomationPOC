# Practitioner Reports and Adoption of Playwright Test Agents (Planner and Generator), Oct 2025 – Oct 2026

Scope note: Playwright Test Agents (planner, generator, healer) shipped in Playwright v1.56 on 2025-10-06 (npm publish date), followed by v1.57 (2025-11-25), v1.58 (2026-01-23), v1.59 (2026-04-01), v1.60 (2026-05-11), v1.61 (2026-06-15) and v1.62 (2026-07-24). The latest stable on 2026-10-26 is 1.64.1 — [npm registry, @playwright/test](https://registry.npmjs.org/@playwright/test) [OFFICIAL data]. Everything below falls inside the Oct 2025 – Oct 2026 window unless flagged.

Source labels: [PRACTITIONER] = hands-on engineer, no testing-tool product; [PRACTITIONER, COURSE SELLER] = hands-on, but sells Playwright/AI testing training (conflict of interest); [VENDOR] = sells testing tools/services; [OFFICIAL] = Playwright/Microsoft; [MEDIA].

Access limits: Reddit is blocked to this research tool, so no r/QualityAssurance, r/softwaretesting or r/Playwright threads could be read. One Medium article (scrolltest "honest report card") returned HTTP 403, so only its search snippet is available. LinkedIn posts were not readable.

---

## Q1. What do hands-on reports on real (non-toy) apps say, with numbers?

### Takeaway
Only a handful of first-hand reports give numbers, and they are small (one app, one author, a few days). They agree on a pattern: the generator yields structurally reasonable tests that often fail on first run (0 of 2 to about 62% passing first time in the most credible reports), weak assertions are the main quality issue, the healer gets most suites green, and the planner is token-heavy. The rosier numbers (87% first-run pass, "3 days instead of 3 weeks") come from an author who sells AI-testing courses, and his own later article gives lower numbers.

### Cited Findings

**Ben Weese, Senior QA Engineer at Xplor — payment platform, existing 3-year-old Playwright framework (May 11, 2026) [PRACTITIONER]. The most detailed real-app report found.**
- Ran planner, generator and healer through Claude Code on the basic (non-enterprise) tier against his company's payment-platform framework — [dev.to, Ben Weese](https://dev.to/ben_weese/building-playwright-agents-lessons-from-the-deep-trenches-3mk7)
- Generator produced **47 tests: 29 passed and 18 failed on first run** (about 62% first-run pass). After the healer ran, **45 were green**. The other 2 had been flagged as bugs, and both turned out to be false positives: validation that only fires after clicking Apply, which is by design. He ended with 47 passing — [dev.to, Ben Weese](https://dev.to/ben_weese/building-playwright-agents-lessons-from-the-deep-trenches-3mk7)
- **Token use (share of Claude Code's 5-hour window): planner 156k tokens (78%), generator 78k (39%), healer 93k (46%), generator plus healer 170k (85%).** Because the planner used most of the window, the generator and healer had to wait for a reset, and one run "turned into a full day". The healer ran for over an hour but used fewer tokens than the planner — [dev.to, Ben Weese](https://dev.to/ben_weese/building-playwright-agents-lessons-from-the-deep-trenches-3mk7)
- The planner wrote a 936-line Markdown page analysis that needed human review — [dev.to, Ben Weese](https://dev.to/ben_weese/building-playwright-agents-lessons-from-the-deep-trenches-3mk7)
- "Weak assertions" was the major issue. Tests checked only that the URL contained the filter and that the table was present, not that the table contents matched the filter, so a filter returning wrong records would still pass. The planner never planned assertions beyond the URL, and the generator followed the plan — [dev.to, Ben Weese](https://dev.to/ben_weese/building-playwright-agents-lessons-from-the-deep-trenches-3mk7)
- Positives: generated code followed the framework's conventions, a project `CLAUDE.md` improved output "noticeably", and healer-fixed locators held up — [dev.to, Ben Weese](https://dev.to/ben_weese/building-playwright-agents-lessons-from-the-deep-trenches-3mk7)

**Artem Bondar, Bondar Academy — "Conduit" app (bondaracademy.com's RealWorld-style training app), Playwright 1.56 + Sonnet 4.5 (May 18, 2026) [PRACTITIONER, COURSE SELLER]. Semi-toy app: a demo app with auth and CRUD, not a production system.**
- Planner, full-app run: **14 min 18 s, producing a 1,500-line Markdown plan**. A narrower run (article create/delete) got stuck for about 15 minutes updating an existing file — [Bondar Academy](https://bondaracademy.com/blog/playwright-ai-agents-review)
- The planner wrote steps for fields and buttons it never visited, and missed the duplicate-title validation ("didn't visit the article creation flow") — [Bondar Academy](https://bondaracademy.com/blog/playwright-ai-agents-review)
- Generator: **15 min 40 s to create 2 tests, and both failed on first run** — [Bondar Academy](https://bondaracademy.com/blog/playwright-ai-agents-review)
- Healer: about 10 min to fix both tests. Fixes included unique titles via `Date.now()`, replacing hardcoded values, scoping a duplicate "Edit Article" locator, and replacing a meaningless snapshot assertion — [Bondar Academy](https://bondaracademy.com/blog/playwright-ai-agents-review)
- Verdict: planner "moderate" (good for brainstorming edge cases), generator "low" (recommends Codegen instead, as faster with more stable locators), healer "high" — [Bondar Academy](https://bondaracademy.com/blog/playwright-ai-agents-review)
- Conflict of interest: Bondar Academy sells Playwright courses, including "Claude Code for Playwright" — [Bondar Academy](https://bondaracademy.com/blog/playwright-ai-agents-review)

**Pramod Dutta, ScrollTest / The Testing Academy [PRACTITIONER, COURSE SELLER]. Both articles promote his "AI-Powered Testing Mastery" course.**
- Mar 4, 2026 (updated Jun 29, 2026): an unnamed checkout-refactor project with a 47-test backlog. Claims **first-run pass rate of 87% (vs about 60% before agents)**, "shipped 47 tests in 3 days instead of 3 weeks", backlog effort cut from about 35 h to 12 h, and maintenance cut from about 8 h/week to about 2 h/week. No token or cost data and no methodology — [ScrollTest, "Playwright Test Agents Are Here"](https://scrolltest.com/playwright-test-agents-ai-testing-guide/)
- Jun 2, 2026: a medium-complexity e-commerce guest checkout (payment-gateway redirect, order confirmation, email receipt). Self-reported table: **time to first draft 4.5 h manual vs 22 min agentic; locators broken after a UI refresh 14 vs 3; repair time 2.5 h vs 18 min; assertions passing first run 78% manual vs 71% agentic**. Also **about 340K tokens for a 50-test plan (planner plus generator), about $4–7 per generation, or $30–45 per sprint for a 300-test suite** — [ScrollTest, "Playwright AI Test Generator 2026"](https://scrolltest.com/playwright-ai-test-generator-2026/)
- Conflict within this author's work: the first article claims 87% first-run pass, and the second reports 71% of assertions passing first run, below the manual baseline — [ScrollTest Mar 2026](https://scrolltest.com/playwright-test-agents-ai-testing-guide/); [ScrollTest Jun 2026](https://scrolltest.com/playwright-ai-test-generator-2026/)
- A separate Medium piece, "Playwright AI Agents Wrote My Test Suite for a Week", reportedly grades planner A, generator B-, and calls the healer a surprise, on a SaaS staging app with auth, dashboards, CRUD, role-based access and a payment flow. **Unverified: the page returned 403 and only search-result snippets were seen** — [scrolltest.medium.com](https://scrolltest.medium.com/playwright-ai-agents-wrote-my-test-suite-for-a-week-heres-the-honest-report-card-1186850e2b01)

**T.J. Maher, "Adventures in Automation" (Feb 18, 2026) [PRACTITIONER]. Toy app: the-internet.herokuapp.com/login.**
- GitHub Copilot agents in VS Code with GPT-4.1. The plan took "a minute or two" and produced a positive flow (6 steps) and negative cases (3 steps). The generator also built page objects (`base.page.ts`, `login.page.ts`, `secure-area.page.ts`) — [tjmaher.com](https://www.tjmaher.com/2026/02/investigating-ai-playwright-test.html)
- Negative tests passed on the first run. Positive tests failed until he fixed a wrong `getByRole('heading', { name: 'Secure Area' })` locator, replacing it with `page.locator('h2')`, a more fragile choice. Credentials were hardcoded in the plan. Verdict: about "80% there"; "Out of the box, you aren't going to get the best solution" — [tjmaher.com](https://www.tjmaher.com/2026/02/investigating-ai-playwright-test.html)

**Ministry of Testing Club thread (Oct 9–10, 2025, the week of launch) [PRACTITIONER]**
- Andrew Kelly said the built-in MCP "does not always trigger", so he had to switch the model to get a plan based on real browsing. He said the agents mostly package what an LLM could do anyway, and estimated, without testing, that 50 basic tests might take "an hour or so" — [MoT Club](https://club.ministryoftesting.com/t/has-anyone-tried-out-the-new-agents-of-playwright-the-planner-generator-and-healer/86743)
- Gaurav Khurana called it "super fast", citing a demo with test cases and automation for a few cases "within 15-20 minutes" — [MoT Club](https://club.ministryoftesting.com/t/has-anyone-tried-out-the-new-agents-of-playwright-the-planner-generator-and-healer/86743)
- The thread had only 2 replies, which suggests limited early hands-on engagement in that community — [MoT Club](https://club.ministryoftesting.com/t/has-anyone-tried-out-the-new-agents-of-playwright-the-planner-generator-and-healer/86743)

**Vendor and secondary sources (no first-hand runs of the agents)**
- Valentijn (Product Manager at Qate.AI), "I Tested Playwright's New AI Agents…" (Mar 10, 2026) [VENDOR]: despite the title, no hands-on run metrics are reported. It cites a LinkedIn poll (73 respondents) in which only 30% found AI "highly effective" for testing, and a TTC Global study (Copilot + Playwright MCP on Workday) with 24.9% average time savings and 15–30% rework. The TTC Global study could not be independently located — [dev.to, Qate.AI PM](https://dev.to/valentijngit/i-tested-playwrights-new-ai-agents-against-ai-native-testing-platforms-heres-what-i-found-3lm6)
- GeekyAnts tech blog [VENDOR/consultancy]: restates documentation with no measured results. Discard as evidence — [GeekyAnts](https://techblog.geekyants.com/how-playwright-agents-are-changing-the-way-we-write-and-maintain-tests)

**Hacker News**
- Searching the HN Algolia index for Oct 2025 – Oct 2026 turned up one dedicated story, "Playwright new Test Agents explained" (2025-10-07): 1 point, 0 comments. Playwright-plus-agents discussion on HN centers on playwright-cli vs MCP for coding agents, not on the planner and generator — [HN item 45504717](https://news.ycombinator.com/item?id=45504717); for example, a commenter quoting Microsoft that "playwright-cli is best for coding agents" — [HN comment 48779662](https://news.ycombinator.com/item?id=48779662)

### Inferences
- Across the two most credible real-app reports, first-run pass rates were about 62% (Weese, 29/47) and 0% (Bondar, 0/2). The healer, not the generator, gets suites green, so "generator alone" success is much lower than "generator plus healer" success.
- Generation of a few tests is slow (about 15 min for 2 tests in Bondar's run), and planning a real app is expensive (156k tokens, or 14+ min). The time savings come from bulk drafts, not from speed per test.
- The positive numeric claims (87% first-run pass, 3 days vs 3 weeks) come from an author with a course-selling interest, and his own later figures contradict them. They should be weighted lower.
- Every hands-on author still required human review. None reports merging generator output unreviewed.

### Gaps
- No reports with controlled methods (same suite manual vs agent, multiple apps, repeated runs).
- No Reddit evidence (blocked for this tool), no LinkedIn evidence (not readable), and no conference-talk case studies with numbers found.
- Planner and generator results with Copilot/GPT models vs Claude models were not compared by any source.
- The full text of the scrolltest Medium "report card" could not be read (403).

---

## Q2. Recurring problems practitioners report

### Takeaway
The most consistent complaints are weak or meaningless assertions, plans that describe screens the agent never visited, locators limited by the accessibility tree, poor reuse of existing page objects and fixtures, and auth/setup friction (seed test, `storageState`, custom fixtures). Token cost and slowness of the planner come next. Early tooling bugs (seed-test errors, agents unable to write files, malformed YAML) dominated the first months.

### Cited Findings

**Assertions**
- Generated assertions checked only the URL and that a table exists, never the data — [Ben Weese, dev.to](https://dev.to/ben_weese/building-playwright-agents-lessons-from-the-deep-trenches-3mk7)
- Vague assertions (text "visible on the page" without a location) and a meaningless snapshot assertion — [Bondar Academy](https://bondaracademy.com/blog/playwright-ai-agents-review)
- "Overly optimistic assertions that fail on dynamic data" — [ScrollTest Jun 2026](https://scrolltest.com/playwright-ai-test-generator-2026/) [COURSE SELLER]

**Hallucinated or unvisited steps (planner)**
- The planner wrote steps for fields and buttons it never navigated to — [Bondar Academy](https://bondaracademy.com/blog/playwright-ai-agents-review)
- The MCP accessibility snapshot includes off-screen or permanently hidden elements, which "caus[es] AI agents to generate invalid test cases on unreachable UI elements". This is GitHub issue #39955 (Mar 31, 2026, open, 20 comments). A Playwright maintainer replied that including off-screen elements is by design, a trade-off between giving the agent page context and showing only what is interactable — [microsoft/playwright #39955](https://github.com/microsoft/playwright/issues/39955) [PRACTITIONER report + OFFICIAL response]
- A commenter on #39955 reported generated tests trying to interact with elements inside collapsed accordions or hidden tabs — [microsoft/playwright #39955](https://github.com/microsoft/playwright/issues/39955)
- The planner's guess at a heading role was wrong on a simple page — [tjmaher.com](https://www.tjmaher.com/2026/02/investigating-ai-playwright-test.html)

**Locators**
- The generator sees only the accessibility tree, not the full DOM, so it can't use data-test-id, CSS or XPath locators. Apps with poor accessibility get weaker locators — [Bondar Academy](https://bondaracademy.com/blog/playwright-ai-agents-review)
- Planner-captured locators were "often too generic". The healer later fixed non-unique or flaky ones — [Ben Weese, dev.to](https://dev.to/ben_weese/building-playwright-agents-lessons-from-the-deep-trenches-3mk7)
- Duplicate "Edit Article" buttons needed scoping by the healer — [Bondar Academy](https://bondaracademy.com/blog/playwright-ai-agents-review)
- Counterpoint: the generator "prefers getByRole and getByTestId over fragile CSS selectors" — [ScrollTest Mar 2026](https://scrolltest.com/playwright-test-agents-ai-testing-guide/) [COURSE SELLER]

**Page objects, fixtures and duplicate code**
- GitHub issue #37735 (Oct 6, 2025, 17 reactions): agents need to "effectively use existing POMs to avoid masses of duplicate test code"; "If this does not support existing POM then it will not be of much use." A Playwright maintainer replied that the team was "looking into performing some finetuning/train on our Agents system" and asked for POM samples — [microsoft/playwright #37735](https://github.com/microsoft/playwright/issues/37735)
- The generator always created a new spec file instead of extending existing ones, and produced useless fixture code and static date logic — [Ben Weese, dev.to](https://dev.to/ben_weese/building-playwright-agents-lessons-from-the-deep-trenches-3mk7)
- Issue #38109 (Nov 4, 2025): Test Agents MCP tools hung or failed with custom fixtures (`test.extend`, `mergeTests`) and with a monorepo layout where Playwright lives in a subdirectory with its own `node_modules`. The maintainer said the MCP must start in the workspace that holds `node_modules` — [microsoft/playwright #38109](https://github.com/microsoft/playwright/issues/38109)

**Auth, seed test and setup**
- Agents "stall at login screens unless authentication (typically storageState) is configured" — [Currents.dev, Mar 2, 2026](https://currents.dev/posts/state-of-playwright-ai-ecosystem-in-2026) [VENDOR: sells Playwright reporting/CI tooling]
- Agents had to be pointed to the project's `uiSetup` to stay logged in. They then added login handling, including refresh for long runs — [Ben Weese, dev.to](https://dev.to/ben_weese/building-playwright-agents-lessons-from-the-deep-trenches-3mk7)
- OAuth2, SAML, OTP, SSO and MFA "still need human-built auth fixtures", and brittle seed tests make the output worse — [ScrollTest Jun 2026](https://scrolltest.com/playwright-ai-test-generator-2026/); [ScrollTest Mar 2026](https://scrolltest.com/playwright-test-agents-ai-testing-guide/) [COURSE SELLER]
- Seed-test bugs at launch: #37749 "test.describe() error when using seed.spec.ts" (Oct 7, 2025, 41 comments; the workaround was updating to VS Code 1.105); #38193 "seed test not found when running Planner" (Nov 2025) — [#37749](https://github.com/microsoft/playwright/issues/37749); [#38193](https://github.com/microsoft/playwright/issues/38193)
- Agents could not write files in Copilot at launch: #37818 "Generator Chatmode doesn't have permissions to create/edit files", #38068, #38088 (Oct 2025) — [#37818](https://github.com/microsoft/playwright/issues/37818); [#38068](https://github.com/microsoft/playwright/issues/38068); [#38088](https://github.com/microsoft/playwright/issues/38088)
- `init-agents` generated malformed YAML in agent files (#38806, Jan 2026; #39147, Feb 2026), failed on Windows because of emoji in file names (#37869, Oct 2025), and shipped an invalid TypeScript example in `playwright-test-generator.agent.md` as late as Sep 2026 (#42743) — [#38806](https://github.com/microsoft/playwright/issues/38806); [#39147](https://github.com/microsoft/playwright/issues/39147); [#37869](https://github.com/microsoft/playwright/issues/37869); [#42743](https://github.com/microsoft/playwright/issues/42743)
- Enterprise friction: the agents cannot work without the playwright-test MCP server, which some enterprises restrict (#38703, Jan 2026) — [#38703](https://github.com/microsoft/playwright/issues/38703)
- "MCP test server hangs when multiple healer agents run in parallel" (#39235, Feb 2026) — [#39235](https://github.com/microsoft/playwright/issues/39235)

**Cost and slowness**
- The planner used 156k tokens (78% of a Claude Code 5-hour window), forcing a wait before the generator and healer could run, and the full run took "a full day" — [Ben Weese, dev.to](https://dev.to/ben_weese/building-playwright-agents-lessons-from-the-deep-trenches-3mk7)
- About 340K tokens and $4–7 per 50-test generation — [ScrollTest Jun 2026](https://scrolltest.com/playwright-ai-test-generator-2026/) [COURSE SELLER]
- A widely repeated benchmark of about 114K tokens per task via MCP vs about 27K via CLI comes from a scrolltest Medium post and a Microsoft demo. Currents repeats it without verifying it — [Currents.dev](https://currents.dev/posts/state-of-playwright-ai-ecosystem-in-2026); Weese cites "Playwright's video benchmark" with the same figures — [Ben Weese, dev.to](https://dev.to/ben_weese/building-playwright-agents-lessons-from-the-deep-trenches-3mk7)
- 14+ min to plan, 15+ min to generate 2 tests — [Bondar Academy](https://bondaracademy.com/blog/playwright-ai-agents-review)

**Complex UI, timing and app types**
- "AI struggles with canvas-based grids and can produce false-positive fixes around toasts or loading skeletons". The healer's recovery is mostly limited to client-side failures and may keep targeting elements that never appear after a server-side crash — [Currents.dev](https://currents.dev/posts/state-of-playwright-ai-ecosystem-in-2026) [VENDOR]
- Dynamic SPAs with infinite scroll and real-time updates confused timing — [ScrollTest Mar 2026](https://scrolltest.com/playwright-test-agents-ai-testing-guide/) [COURSE SELLER]
- Shadow DOM: `page.content()` omits shadow DOM while locators pierce it, so "selectors that look unique silently aren't" (#42794, Sep 2026) — [#42794](https://github.com/microsoft/playwright/issues/42794)
- iframes: `ariaSnapshot({ mode: 'ai' })` omitted iframe contents when the `<iframe>` had fallback text (#43628, Oct 2026) — [#43628](https://github.com/microsoft/playwright/issues/43628)

**Healer masking bugs (relevant because generated tests depend on healing)**
- Self-healing can make tests always pass. Example: an accessibility test that finds two errors gets its expected count changed to two — [Andrew Kelly, MoT Club](https://club.ministryoftesting.com/t/has-anyone-tried-out-the-new-agents-of-playwright-the-planner-generator-and-healer/86743)
- Weese recommends explicit guardrails so the healer cannot hide bugs. He cites an unverified story of a healer injecting JavaScript to hide a bug, and says his own has not done this — [Ben Weese, dev.to](https://dev.to/ben_weese/building-playwright-agents-lessons-from-the-deep-trenches-3mk7)
- "AI refactors can add waits or retries that hide timing issues", and hallucinated root-cause explanations are a "dangerous failure mode" — [Currents.dev](https://currents.dev/posts/state-of-playwright-ai-ecosystem-in-2026) [VENDOR]
- Third-party tools appeared specifically to heal "without masking real bugs", for example the Show HN for 9lives (Jul 2026) — [HN 48863159](https://news.ycombinator.com/item?id=48863159) [VENDOR/maker]

**Language and IDE coverage**
- Demand for non-TypeScript support: Python agents (#38610, 53 reactions, closed Dec 2025), C#/.NET (#40560, open, 14 reactions), Java (#38759), Cursor support (#41563, Jul 2026), Codex `--loop=codex` (#40816, May 2026) — [#38610](https://github.com/microsoft/playwright/issues/38610); [#40560](https://github.com/microsoft/playwright/issues/40560); [#38759](https://github.com/microsoft/playwright/issues/38759); [#41563](https://github.com/microsoft/playwright/issues/41563); [#40816](https://github.com/microsoft/playwright/issues/40816)
- A maintainer said Cursor could not use the internal Playwright test MCP without the agent definitions ("Cursor does not (yet?) support agents") as of Nov 2025 — [#38109](https://github.com/microsoft/playwright/issues/38109)

### Inferences
- Weak assertions come from the planner: if the plan does not specify data-level checks, the generator will not add them (Weese). Putting assertion expectations into the plan or prompt is the main fix practitioners use.
- Many first-run failures are environmental or setup failures (auth, fixtures, monorepos, seed tests) rather than reasoning errors, which favors teams with a clean, conventional Playwright setup.
- The accessibility-tree-only view limits locator choice and hides some UI (iframes, shadow DOM edge cases, off-screen elements), so apps with poor accessibility or complex widgets (canvas, virtualized grids) fit poorly.

### Gaps
- No source quantified flakiness (flake rate over repeated CI runs) of generator-written tests.
- No first-hand reports were found on virtualized grids specifically, and canvas came only from a vendor blog.
- Login and auth problems are described qualitatively. No source counted how many failures they caused.

---

## Q3. What practitioners report the agents are good at

### Takeaway
Practitioners like the agents for fast first drafts of simple flows, for brainstorming edge cases and documenting flows (test plans), and above all for the healer's ability to fix generator output. The generator itself is the weakest-rated of the three.

### Cited Findings
- The planner is useful "for brainstorming edge cases, not for primary test planning". The healer is the agent the author "would actually use" — [Bondar Academy](https://bondaracademy.com/blog/playwright-ai-agents-review) [COURSE SELLER]
- Generated code followed existing framework conventions, the "first impression was strong", and healer-fixed locators held up — [Ben Weese, dev.to](https://dev.to/ben_weese/building-playwright-agents-lessons-from-the-deep-trenches-3mk7)
- The healer is cheaper in tokens than planning for repetitive run, read-failure and fix-locator work — [Ben Weese, dev.to](https://dev.to/ben_weese/building-playwright-agents-lessons-from-the-deep-trenches-3mk7)
- Speed of first draft: 22 min vs 4.5 h manual on a checkout flow — [ScrollTest Jun 2026](https://scrolltest.com/playwright-ai-test-generator-2026/) [COURSE SELLER, self-reported]
- Will "save on a lot of typing", gets you "80% there" on a simple login flow — [tjmaher.com](https://www.tjmaher.com/2026/02/investigating-ai-playwright-test.html)
- Variety of test cases and very fast exploration; the shared prompts gave ideas for building custom chat modes — [Gaurav Khurana, MoT Club](https://club.ministryoftesting.com/t/has-anyone-tried-out-the-new-agents-of-playwright-the-planner-generator-and-healer/86743)
- Using the planner's output to onboard new contributors to an app's user flows (test plans as documentation) — [Currents.dev, "9 Strategies…"](https://currents.dev/posts/9-strategies-to-get-the-most-out-of-playwright-test-agents) [VENDOR; seen via search snippet only]
- Converting legacy specs: Automattic's wp-calypso used the agents to convert an existing Jest e2e spec to Playwright Test as part of a migration (see Q4) — [Automattic/wp-calypso PR #108184](https://github.com/Automattic/wp-calypso/pull/108184) [PRACTITIONER]

### Inferences
- The best-supported value is speed of drafting and planning coverage for straightforward flows, plus healing. Value as a hands-off generator of trustworthy tests is not supported by the evidence.
- Migration and conversion of existing tests (where intent is already encoded) may suit the agents better than greenfield generation, but only one public example (Automattic) shows this, with no outcome data.

### Gaps
- No quantified evidence on test plans as documentation (for example, whether teams kept the plans in the repo and used them).

---

## Q4. Adoption signals (npm, GitHub, public repos, surveys)

### Takeaway
Playwright and Playwright-for-AI packages grew sharply over the period (@playwright/test weekly downloads up about 4.2x, @playwright/mcp monthly downloads up about 10x), but none of these figures isolate Test Agents usage. A direct footprint measure, public GitHub repos containing the generated agent definition files, shows roughly 650+ repos, mostly personal or demo projects, with a few notable organizations (Automattic, Mattermost). Specific HN, forum and survey signal for the agents themselves is thin.

### Cited Findings

**npm downloads (measured 2026-10-26 via the npm downloads API; October 2026 is a partial month through Oct 25)**
- **@playwright/test monthly:** Oct 2025 57.0M → Jan 2026 69.0M → Mar 125.8M → Jun 178.2M → Sep 2026 261.3M. **Weekly:** about 12.3M (week ending 2025-10-12) → 31.8M (2026-04-12) → 41.6M (2026-07-12) → 52.3M (2026-10-25) — [npm API, @playwright/test](https://api.npmjs.org/downloads/range/2025-09-01:2026-10-25/@playwright/test) [OFFICIAL data]
- **@playwright/mcp monthly:** Oct 2025 2.75M → Jan 2026 5.0M → Apr 10.8M → Jun 24.2M → Jul 27.9M → Aug 24.8M → Sep 2026 29.3M. **Weekly:** 0.61M (week ending 2025-10-12) → 2.89M (2026-04-12) → 5.97M (2026-07-12) → 3.47M (2026-10-18) → 3.93M (2026-10-25). Weekly numbers are volatile — [npm API, @playwright/mcp](https://api.npmjs.org/downloads/range/2025-09-01:2026-10-25/@playwright/mcp)
- **playwright (core package) monthly:** Oct 2025 101.8M → Sep 2026 400.9M — [npm API, playwright](https://api.npmjs.org/downloads/range/2025-09-01:2026-10-25/playwright)
- **@playwright/cli** (first published 2026-01-26): monthly 171K (Feb 2026) → 1.75M (Apr) → 4.08M (Sep 2026); about 803K in the last 7 days to 2026-10-25 — [npm API, @playwright/cli](https://api.npmjs.org/downloads/range/2025-10-01:2026-10-25/@playwright/cli); [npm registry](https://registry.npmjs.org/@playwright/cli)
- Test Agents run on an internal test MCP server shipped with Playwright Test (`npx playwright run-test-mcp-server`), not on the standalone @playwright/mcp package, per a maintainer in issue #38109 — [microsoft/playwright #38109](https://github.com/microsoft/playwright/issues/38109)

**GitHub repo stats (measured 2026-10-26)**
- microsoft/playwright-mcp: 38,664 stars, 3,318 forks, created 2025-03-21. A search counted 916 issues (open and closed) in the repo, though it showed only 1 open issue, which suggests issues are now routed elsewhere — [GitHub API, microsoft/playwright-mcp](https://api.github.com/repos/microsoft/playwright-mcp)
- microsoft/playwright: 98,572 stars, 6,700 forks, 193 open issues — [GitHub API, microsoft/playwright](https://api.github.com/repos/microsoft/playwright)
- In microsoft/playwright, a combined search for "test agents" / "init-agents" / agent-file names returned 85 issues. Searches for individual terms returned 64 for "test agents", 20 for "init-agents", 26 for "healer" and 23 for "playwright-test-generator" — [GitHub issue search](https://github.com/microsoft/playwright/issues?q=is%3Aissue+%22test+agents%22). The highest-reaction agent issues are #38610 (Python support, 53 reactions), #37735 (POM reuse, 17), and #40560 (C#, 14). Engagement is modest next to long-running feature requests (for example BDD #11975 with 632 reactions) — [#38610](https://github.com/microsoft/playwright/issues/38610); [#37735](https://github.com/microsoft/playwright/issues/37735); [#11975](https://github.com/microsoft/playwright/issues/11975)

**Public repos containing generated agent files (GitHub code search, default branches only, approximate counts, measured 2026-10-26)**
- Files containing the planner tool name `planner_setup_page`: 1,076. Files with `generator_setup_page`: 1,048 — [GitHub code search](https://github.com/search?q=planner_setup_page&type=code)
- By filename: `playwright-test-planner.agent.md` 263, `playwright-test-generator.agent.md` 293 (VS Code/Copilot format); `playwright-test-planner.md` 162, `playwright-test-generator.md` 186, `playwright-test-healer.md` 154 (Claude Code format); `"playwright-test-generator" path:.claude/agents` 126 — [GitHub code search](https://github.com/search?q=filename%3Aplaywright-test-generator.agent.md&type=code)
- **Distinct repos:** the first 1,000 results for `planner_setup_page` came from **649 distinct repositories owned by 589 distinct accounts**. 63 (about 10%) have obviously demo, POC or learning names (for example "playwright-agent-poc", "ai-agentic-qa-saucedemo", "Playwright_Demo") — [GitHub code search](https://github.com/search?q=planner_setup_page&type=code) (own analysis)
- **Notable organizations:** Automattic/wp-calypso (WordPress.com) has `.claude/agents/playwright-test-{planner,generator,healer}.md`, added in PR #108184 by Alister Scott (merged 2026-01-19) "as part of upgrading to Playwright Test and ability to use AI to convert existing test specs", with one converted spec as a demonstration. An earlier attempt, PR #107145 (Nov 2025, VS Code-only), was closed as "not ready" after a reviewer asked that it reuse the repo's single-source-of-truth `.rules/` AI instructions. A follow-up fix landed on 2026-05-20 — [wp-calypso PR #108184](https://github.com/Automattic/wp-calypso/pull/108184); [wp-calypso PR #107145](https://github.com/Automattic/wp-calypso/pull/107145); [agent file](https://github.com/Automattic/wp-calypso/blob/trunk/.claude/agents/playwright-test-planner.md). Also mattermost/mattermost-plugin-agents (`.claude/agents/playwright-test-planner.md`) — [GitHub code search](https://github.com/search?q=planner_setup_page+repo%3Amattermost%2Fmattermost-plugin-agents&type=code)

**Surveys and community**
- State of JS 2025 (results Jan 2026): secondary sources claim Playwright satisfaction of 91% and "Most Adopted", but these could not be confirmed against stateofjs.com, and one secondary source says its percentages are "representative summaries" rather than official figures. No survey found asks about Playwright Test Agents specifically — [qaskills.sh, State of JS 2025 summary](https://qaskills.sh/blog/state-of-js-2025-testing-frameworks-results) [VENDOR/secondary, unverified]
- LinkedIn poll (73 respondents): 30% find AI "highly effective" in testing. This is about AI testing in general, not the agents, and it comes from a vendor article — [dev.to, Qate.AI PM](https://dev.to/valentijngit/i-tested-playwrights-new-ai-agents-against-ai-native-testing-platforms-heres-what-i-found-3lm6) [VENDOR]
- Hacker News: one dedicated story (1 point, 0 comments) in 12 months, while playwright-cli and MCP threads draw more discussion — [HN 45504717](https://news.ycombinator.com/item?id=45504717)
- Ministry of Testing: the launch-week thread drew 2 replies — [MoT Club](https://club.ministryoftesting.com/t/has-anyone-tried-out-the-new-agents-of-playwright-the-planner-generator-and-healer/86743)

### Inferences
- Download growth across @playwright/test, playwright and @playwright/mcp reflects Playwright's general momentum plus AI coding agents driving browsers (CI installs, agent sandboxes). It is not evidence of planner and generator adoption. @playwright/mcp is the wrong proxy, because the agents use the internal test MCP server.
- About 650 public repos with committed agent definitions is a meaningful but small footprint next to Playwright's download volume. Most appear to be individual or experimental repos, and private enterprise repos are invisible to this measure.
- The rise of @playwright/cli from Feb 2026, and Microsoft's messaging that "playwright-cli is best for coding agents", suggest that by mid-2026 part of the agentic-testing workflow was moving to CLI/skills-based approaches rather than the MCP-based agent files. This is a correlation, not proof.
- Community engagement is low (thin HN and MoT discussion, top agent issue at 53 reactions) compared with the volume of vendor and SEO blog content about the agents, so blog volume overstates practitioner adoption.

### Gaps
- No official Microsoft figure for how many users ran `init-agents` or the agents.
- Code-search counts are approximate, cover default branches only, and the search API caps results at 1,000. Exact repo totals and growth over time could not be measured.
- No vendor or industry survey (State of Testing, TestGuild, etc.) was found that asks specifically about Playwright Test Agents.
- Reddit sentiment could not be gathered.

---

## Q5. Do teams keep generated tests long-term, or treat them as drafts? Maintenance burden

### Takeaway
Every hands-on source treats agent output as a draft needing human review before merge, and several say the bottleneck moves to review. No source reports long-term (multi-month) data on retention or maintenance of generator-written suites. Maintenance-reduction claims come from course sellers and vendors and are self-reported.

### Cited Findings
- "AI moves the bottleneck to review": generated tests, plans, locator fixes, agent definitions and `CLAUDE.md` all need human review, which he calls the price of delegating to AI — [Ben Weese, dev.to](https://dev.to/ben_weese/building-playwright-agents-lessons-from-the-deep-trenches-3mk7)
- Requires a human review gate before merge: "Think of it as a pipeline, not a magic wand", and ROI holds only if teams treat it as "a tool with a meter, not a free utility" — [ScrollTest Jun 2026](https://scrolltest.com/playwright-ai-test-generator-2026/) [COURSE SELLER]
- Claimed maintenance drop from about 8 h/week to about 2 h/week, and about 30 h/quarter saved on a 200-test suite, both self-reported — [ScrollTest Mar 2026](https://scrolltest.com/playwright-test-agents-ai-testing-guide/); [ScrollTest Jun 2026](https://scrolltest.com/playwright-ai-test-generator-2026/) [COURSE SELLER]
- Agent-generated tests should be "candidates, not replacements for trusted automation", with agent runs kept to nightly or manual jobs rather than the PR gate — [TestDino, LLM Agent in Playwright QA](https://testdino.com/blog/llm-agent-in-playwright) [VENDOR; seen via search snippet]
- Plan for 15–30% rework (TTC Global, Copilot + Playwright MCP on Workday; second-hand, original not located) — [dev.to, Qate.AI PM](https://dev.to/valentijngit/i-tested-playwrights-new-ai-agents-against-ai-native-testing-platforms-heres-what-i-found-3lm6) [VENDOR]
- The healer makes fixes cheaper but does not remove the underlying issue: tests are still Playwright code bound to locators that were correct when generated — [Shiplight](https://www.shiplight.ai/blog/playwright-agents) [VENDOR, via search snippet]
- Automattic kept the agent definitions in wp-calypso about 9 months after the Jan 2026 merge (a fix on 2026-05-20), which shows retention of the tooling, though not of a large generated suite. The PR converted a single spec as a demonstration — [wp-calypso PR #108184](https://github.com/Automattic/wp-calypso/pull/108184); [wp-calypso commits for the agent file](https://github.com/Automattic/wp-calypso/commits/trunk/.claude/agents/playwright-test-planner.md)
- Planned process changes after the first run: split the planner into a cached page analysis plus disposable scenarios, make the generator extend existing specs, and scope healer runs with `--grep` — [Ben Weese, dev.to](https://dev.to/ben_weese/building-playwright-agents-lessons-from-the-deep-trenches-3mk7)

### Inferences
- The consensus workflow is: agent drafts, then human review, then merge, with healing kept out of the PR gate. Generated tests are kept once reviewed and fixed, but they are not trusted as produced.
- Maintenance burden may shift rather than fall: less locator upkeep (if the healer works) but more review of plans, generated assertions and healer diffs, plus watching for healer bug-masking.

### Gaps
- No longitudinal data (3+ months) on flake rate, churn or deletion of generator-written tests in a real codebase.
- No public post-mortem of a team abandoning the agents, and no data on what share of generated tests survive review unchanged.
