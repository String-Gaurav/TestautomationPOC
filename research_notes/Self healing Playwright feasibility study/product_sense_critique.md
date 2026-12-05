# AI Product-Sense Critique of the Proposed Self-Healing Playwright Product (as of October 2026)

Scope and conventions used in these notes:
- Framework references such as (Q2), (Q7) and (Q24) point to the user's notes at /Users/gaurav/Downloads/AI_Product_Sense_100_QA_Notes.txt. Blueprint references point to /Users/gaurav/Downloads/AI_Self_Healing_Playwright_Project_Discussion.md.
- Labels: **[Evidence]** = peer-reviewed or dataset-backed, or official documentation or changelog. **[Vendor claim]** = self-reported by a party with a commercial interest. **[Practitioner opinion]** = forum, blog or article opinion. **[Opinion]** in the Inferences sections = this researcher's judgement, not a sourced fact.
- Research date: 21 October 2026. Several pages could not be fetched in full (noted in Gaps).

---

## 1. Q2 / Q24 lens: is AI actually needed, or does a deterministic baseline solve most cases?

### Takeaway
Most locator breakage comes from brittle attribute or structure locators, and two things already handle a large share of it without an LLM: (a) Playwright's role, label and test-id locators plus lint rules, and (b) non-LLM similarity relocalization, which recovers about 96–99% of broken locators in recent research benchmarks. The counterfactual has also moved since the blueprint was written. The baseline is no longer "a human fixes it by hand". It is now "a human approves a fix drafted by a free or bundled coding agent", which shrinks the value an extra AI layer can add.

### Cited Findings
- **[Evidence]** Hammoudi, Rothermel and Tonella (ICST 2016) studied 300 versions of five open-source web apps and found 722 breakages in record/replay (Selenium IDE) tests. Locators caused more than 73% of the breakages. Attribute-based locators alone caused more than 50% of all breakages. The authors caution that this does not prove attribute-based locators are worse, because the base rate of each strategy's usage was unknown. A further 343 breakages from three more apps fit the same taxonomy. — [Morning Paper summary of Hammoudi et al.](https://blog.acolyer.org/2016/05/30/why-do-recordreplay-tests-of-web-applications-break/)
- **[Evidence, secondary citation]** The FSE 2018 VISTA paper cites prior work saying web element locators cause about 74% of test breakages. It is a different dataset from Hammoudi's, so it should not be double-counted. — [Stocco et al., VISTA FSE'18](https://people.ece.ubc.ca/amesbah/resources/papers/fse18-vista.pdf)
- **[Evidence]** Kluge and Stocco (TUM, arXiv May 2025, submitted to EMSE) benchmarked non-LLM, multi-attribute similarity relocalization (Similo and variants):
  - Original Similo relocated 95.8% of elements whose locators all broke (1,926 of about 2,011) on a 10,376-pair extended benchmark. HybridSimilo and Similo++ reached 98.8%.
  - The authors read this as only about 4 in 100 breakages needing manual repair.
  - A naive Tag+Text baseline scored about 82%.
  - The paper cites Leotta et al.: repairing a release took 0.60 h with ID locators versus 3.05 h with XPath locators (about $26 vs $133 per fix in the paper's cost model).
  — [Kluge & Stocco, arXiv 2505.16424](https://arxiv.org/html/2505.16424v1)
- **[Evidence – official docs]** Playwright's guidance:
  - It recommends prioritising user-facing attributes and explicit contracts, and warns that depending on DOM structure leads to failing tests.
  - Codegen picks locators by preferring role, then text, then test id, and refines them until unique.
  - It recommends ESLint and TypeScript checks in CI.
  — [Playwright Best Practices](https://playwright.dev/docs/best-practices)
- **[Evidence – official docs]** Testing Library's priority order puts role, label, placeholder and text queries first, semantic queries (alt, title) second and `getByTestId` last. The reason given is that users cannot see or hear test IDs, so they belong only where role or text matching is impractical. — [Testing Library: About Queries](https://testing-library.com/docs/queries/about/)
- **[Evidence – package docs]** eslint-plugin-playwright ships deterministic rules that enforce the baseline: `no-raw-locators` (disallow raw locators) and `prefer-native-locators` (suggest built-in locators over `page.locator()`, auto-fixable). `no-restricted-locators` was added in v2.5.0 (Jan 2026). — [eslint-plugin-playwright on npm](https://www.npmjs.com/package/eslint-plugin-playwright); [README v2.10.5](https://unpkg.com/eslint-plugin-playwright@2.10.5/README.md)
- **[Vendor-run audit, reproducible script claimed]** QA Guardian scored 17 public Playwright suites with an AI-free scorer that wraps eslint-plugin-playwright:
  - Corpus: 1,228 spec files and 5,664 tests, including Supabase, Grafana, Mattermost, n8n and cal.com.
  - Locator mix: of 17,145 locator calls, 69.9% were role/test-id/text-based and 30.1% were raw `page.locator()` or `frame.locator()`.
  - Locator anti-patterns were 4,060 of 6,415 findings (63%). `no-raw-locators` alone accounted for 3,280.
  - cal.com was only 41.2% role-based. Two repos (livecodes, openplayerjs) had zero role-based locators.
  - Conflict: a dev.to version of the same write-up says 74% of findings were locator anti-patterns.
  — [QA Guardian, State of Playwright Quality 2026](https://qaguardian.com/blog/playwright-test-quality-2026); conflicting figure in [dev.to version](https://dev.to/k4224/we-scored-17-real-playwright-test-suites-the-state-of-playwright-quality-in-2026-5eeh)
- **[Practitioner debate]** A freeCodeCamp issue argues for preferring getByRole and getByText over getByTestId, because role locators catch DOM and accessibility problems that test IDs hide. Even the "best" deterministic convention is contested. — [freeCodeCamp issue #51770](https://github.com/freeCodeCamp/freeCodeCamp/issues/51770)
- **[Practitioner opinion]** In a Ministry of Testing thread, a practitioner said a strong locator strategy (data-test-ids, stable attributes) causes less grief than auto-healing. They would add lightweight fallbacks or retries only for fast-changing UIs, and full self-healing only if flakiness became serious. — [Ministry of Testing thread, 2025](https://club.ministryoftesting.com/t/self-healing-tests-in-web-automation-anyone-using-them-successfully-with-webdriverio-or-playwright/85018)
- **[Evidence]** Breakage and flakiness are different problems. In Romano et al. (ICSE 2021; 235 flaky UI tests from 62 web and Android projects):
  - Async wait caused 45.1% of flakiness, environment 18.7%, test-script logic 19.2% and test-runner API issues 17.0%.
  - DOM selector issues were only 6.8%.
  - The most common fixes were refactoring the test (31.9%), removing it (31.1%) and fixing or adding delays (27.2%).
  — [Romano et al., An Empirical Analysis of UI-based Flaky Tests](https://arxiv.org/html/2103.02669v1)
- **[Vendor claim, source mismatch]** QA Wolf says selectors cause about 28% of real-world test failures, with timing about 30%, test data 14%, visual assertions 10%, runtime errors 8% and interaction changes 10%. The arXiv paper it links (2504.16777) is a study of systemic flakiness in 24 Java projects and contains no such breakdown. Treat the 28% figure as QA Wolf's unverified internal data. — [QA Wolf blog](https://www.qawolf.com/blog/self-healing-test-automation-types); [Parry et al., arXiv 2504.16777](https://arxiv.org/abs/2504.16777)

### Inferences
- **[Opinion] (Q24)** The blueprint's own headline example (`#btn-login` → `#btn-submit`) is fully solved by the deterministic baseline `getByRole('button', {name: 'Login'})`. Any demo or benchmark built on ID or class renames will mainly measure the absence of a baseline, not the value of the product. The benchmark should compare against three baselines:
  1. A role/test-id-locator suite with eslint rules.
  2. Similo-style non-LLM relocalization.
  3. Playwright Healer or Copilot drafting the fix, with a human approving it.
- **[Opinion] (Q2)** The evidence supports the blueprint's "deterministic-first, AI-last" principle. It also suggests the AI layer is needed only in a thin tail: simultaneous text plus structure changes, redesigns, or semantic intent ambiguity. Those are exactly the cases where automatic healing is most dangerous (see section 2) and where coding agents already help (see section 3).
- **[Opinion]** The roughly 30% raw-locator share in real suites (QA Guardian) means there is real room for prevention. Prevention is deterministic and largely free, which points to a linting or migration wedge rather than runtime AI healing (see section 7).
- **[Opinion]** Breakages (deterministic, caused by app change, mostly locator-driven per Hammoudi) and flakiness (intermittent, mostly timing-driven per Romano) need different products. Positioning the product as fixing "flaky tests" would over-promise. A locator healer addresses a minority of flakiness but a majority of change-induced breakage.

### Gaps
- No reliable survey found on the share of teams that adopt data-testid conventions or role-first locator policies. QA Guardian's 69.9% lumps getByTestId with getByRole, so test-id adoption alone cannot be derived. Treat test-id adoption as unknown. It is a good Phase 0 interview question.
- No study found that measures how resilient getByRole or getByTestId locators are compared with CSS/XPath in modern Playwright suites. ReproBreak lists this as future work.
- The Hammoudi data is from 2016 Selenium IDE record/replay tests on older apps. Its transferability to hand-written Playwright suites with semantic locators is unproven.

---

## 2. Q7 lens: cost of a false-positive heal vs a false-negative failure, and a defensible operating point

### Takeaway
The cost is strongly asymmetric. A false negative (the test fails and a human fixes it) costs minutes to hours of visible work. A false positive (a heal onto the wrong element, or a heal that passes a loose assertion) is silent and can let a real defect escape. Practitioners, vendors and the vendors' own default exclusions all point toward a high-precision, low-recall operating point that fails closed, never heals assertions or waits, and gates durable changes behind review.

### Cited Findings
- **[Practitioner / vendor opinion]** Bug0 argues that guessing a replacement element can pick the wrong one and still pass a loose assertion. Its central warning is that healing without an independent check turns visible failures into invisible ones. Bug0 sells a competing engine and service. — [Bug0 blog, 2026](https://bug0.com/blog/self-healing-tests-real-vs-fake-2026)
- **[Practitioner opinion]** Shripad Deshpande (SD Times, May 2026) argues that self-healing fixes structural brittleness but not behavioural brittleness. Example: a healed checkout test still passes when a misleading upsell modal appears. He recommends outcome-focused assertions alongside healing. — [SD Times](https://sdtimes.com/test/self-healing-tests-dont-solve-the-real-problem/)
- **[Practitioner terminology]** Ministry of Testing defines "self-greening": AI adjusts tests until they pass, so the suite stops checking anything useful. — [Ministry of Testing glossary](https://www.ministryoftesting.com/software-testing-glossary/self-greening)
- **[Practitioner opinion]** A Ministry of Testing poster notes that silent fixes make debugging harder and that teams sometimes prefer to know something broke. — [Ministry of Testing thread](https://club.ministryoftesting.com/t/self-healing-tests-in-web-automation-anyone-using-them-successfully-with-webdriverio-or-playwright/85018)
- **[Vendor design argument]** A UiPath community agent author argues that one silent false heal can cost more than a year of saved locator maintenance. For that reason the agent gates heals behind a confidence threshold and an error-state check. — [UiPath forum, SelfHeal QA](https://forum.uipath.com/t/selfheal-qa-a-uipath-coded-agent-that-heals-brittle-ui-tests-and-refuses-to-heal-real-bugs/5770069)
- **[Evidence – vendor docs, revealed preference]** Katalon:
  - Its documentation warns that enabling healing on Wait and Verify keywords can cause false positives and flaky tests, and recommends healing only interaction steps.
  - A fixed, non-removable list of Verify and Wait keywords is auto-excluded from healing.
  - AI healing runs only after classic locator fallback fails.
  - Proposed replacements must be Approved or Discarded in Self-Healing Insights.
  — [Katalon docs](https://docs.katalon.com/katalon-studio/maintain-tests/self-healing-tests-in-katalon-studio)
- **[Vendor claim]** QA Wolf says patching a selector when a slow API caused a missing element produces false passes that hide real defects. Its example: after an expired session, a patched selector matches an element on the login page. — [QA Wolf](https://www.qawolf.com/blog/self-healing-test-automation-types)
- **[Evidence – vendor docs]** Healenium's sample config uses `score-cap = 0.5`, meaning heal when match probability is at least 50%, together with `heal-enabled = true` and `recovery-tries = 1`. This is a permissive threshold by default example. The blueprint itself notes that such scores are not calibrated probabilities. — [healenium-web README](https://github.com/healenium/healenium-web)
- **[Evidence – official docs]** If Playwright's Healer agent believes the functionality is broken, it can produce a skipped test instead of a passing one. The documentation does not detail the guardrails. — [Playwright Test Agents](https://playwright.dev/docs/test-agents)
- **[Cost of a false negative – mixed quality]**
  - BrowserStack's November 2025 press release says teams spend an average of 15 minutes fixing each broken locator. The figure is unsourced. — [BrowserStack release via PureAI](https://pureai.com/blogs/the-pure-ai-blog/2025/11/browserstack-launches-ai-self-healing-agent.aspx)
  - Leotta et al. (via Kluge & Stocco) report 0.60 h per release with ID locators and 3.05 h with XPath. — [arXiv 2505.16424](https://arxiv.org/html/2505.16424v1)
- **[Unverified statistic]** A Ranorex post cites a study of 437 enterprise implementations reporting 23% higher false-positive rates with self-healing. The underlying study could not be traced. Do not rely on it. — [Ranorex blog](https://www.ranorex.com/blog/test-automation-learning-gap/)

### Inferences
- **[Opinion] (Q7)** Optimise for precision. For a QA tool, the wrong-heal rate is the trust-destroying error (Q28, Q95). Missed heals cost roughly the status quo, and with Copilot or Healer that cost is now often minutes. A defensible operating point:
  - Target a wrong-element and false-pass rate of about zero on the negative benchmark cases (lookalike buttons, removed features, session-expired redirects).
  - Accept recall of perhaps 50–70% of locator-only breaks.
  - Report both numbers side by side.
  These figures are a suggested target, not a sourced benchmark.
- **[Opinion]** Concrete constraints, consistent with Katalon's revealed preference and the blueprint's §17.1:
  - Never heal assertions, waits, or negative or absence checks.
  - Heal only interaction steps.
  - Require identical role plus a near-identical accessible name, or a test-id match.
  - Require a score margin over the second-best candidate.
  - Fail closed on any ambiguity.
  - Never auto-heal mutating or non-idempotent actions.
  - Require a downstream business assertion to pass before any persistence.
- **[Opinion]** "Healed then skipped" behaviour (Playwright Healer) and "healed then passed" behaviour (runtime healers) are both forms of silent signal loss. A differentiated product would make every heal loud: a PR, an annotation, or a failed "needs review" status, instead of green.

### Gaps
- No independent, published false-repair (wrong-element) rate exists for any commercial healer (BrowserStack, Katalon, mabl, Testim, Momentic). Vendor docs describe review flows but publish no precision numbers.
- No data found on how often wrong-element heals led to escaped production defects in practice. All evidence is argument or illustration.

---

## 3. Q31 / Q78 / Q85 / Q88 lens: what moat could a solo founder have against BrowserStack, Katalon, Momentic, Playwright Healer and coding agents?

### Takeaway
Locator repair is being commoditised from two directions. Platform vendors bundle runtime healing and PR-based fixes, and coding agents (Copilot, Claude Code with Playwright MCP, Playwright's own Healer) now repair failing tests in CI with a single click or comment. A solo founder fails the six-month copy test (Q31) on features. The only plausible moats are trust and evidence (published precision on an independent benchmark), EU and self-hosted data control, and deep workflow integration for a narrow vertical. None of these is strong.

### Cited Findings
- **[Evidence – official docs]** Playwright's Healer agent replays failing steps, inspects the current UI, suggests patches (locator update, wait adjustment, data fix) and re-runs until the test passes or guardrails stop it. It is generated with `npx playwright init-agents --loop=vscode|claude|codex|opencode`. — [Playwright Test Agents](https://playwright.dev/docs/test-agents)
- **[Secondary]** The Test Agents (Planner, Generator, Healer) shipped in Playwright v1.56 in October 2025. Later releases went up to at least 1.59 (April 2026), per a blog summary. — [Augment Code guide](https://www.augmentcode.com/guides/what-are-self-healing-tests); [TestDino release summary](https://testdino.com/blog/playwright-2026-new-features/)
- **[Evidence – GitHub changelog]** Since July 2025, Copilot coding agent has had the GitHub MCP server and Playwright enabled by default. It uses the browser to reproduce bugs and verify its own changes, and attaches screenshots to PRs. — [GitHub changelog 2025-07-02](https://github.blog/changelog/2025-07-02-copilot-coding-agent-now-has-its-own-web-browser/)
- **[Evidence – GitHub changelog]** Copilot's CI-repair features:
  - May 2026: Copilot Business and Enterprise gained a one-click **Fix with Copilot** button on failed Actions runs. Copilot investigates, pushes a fix to the branch and tags the user for review. The changelog names fixing tests and linter failures as suitable tasks. — [GitHub changelog 2026-05-18](https://github.blog/changelog/2026-05-18-one-click-fixes-for-failing-actions-with-copilot-cloud-agent/)
  - June 2026: extended to Pro, Pro+ and Max. — [GitHub changelog 2026-06-04](https://github.blog/changelog/2026-06-04-fix-with-copilot-for-failing-actions-now-in-pro-pro-and-max/)
  - July 2026: available from GitHub Mobile. — [GitHub changelog 2026-07-23](https://github.blog/changelog/2026-07-23-github-mobile-fix-failing-actions-checks-with-copilot-cloud-agent)
  - March 2026: commenting "@copilot fix the failing tests" on any PR works on the existing branch. — [GitHub changelog 2026-03-24](https://github.blog/changelog/2026-03-24-ask-copilot-to-make-changes-to-any-pull-request/)
- **[Evidence – vendor/official blog]** Microsoft's Playwright guidance promotes "Copy as Prompt" from the HTML report, Trace Viewer and UI Mode to hand failure context to Copilot for AI debugging. — [Microsoft Developer blog, Aug 2025](https://developer.microsoft.com/blog/the-complete-playwright-end-to-end-story-tools-ai-and-real-world-workflows/)
- **[Practitioner / community]** Claude Code CI patterns already exist:
  - A Zenn article shows `anthropics/claude-code-action` triggered on failed PR test steps. — [Zenn (pepabo)](https://zenn.dev/pepabo/articles/83d209cd82c67d)
  - A community "claude-autofix-action" sends failing tests to Claude and opens a fix PR. It is a community project and its code was not verified. — [claude-autofix-action](https://tomevault.io/tome/enriconunes/claude-autofix-action)
- **[Practitioner, from search snippet]** A Decipher guide on debugging Playwright with Claude Code:
  - Workflow: Claude Code reads traces while Playwright MCP inspects the live app.
  - Warning: without instruction to diagnose first, the agent tends to jump to quick fixes such as `waitForTimeout` or selector swaps.
  - Limitation: the Healer still has to be invoked and cannot handle larger product changes.
  The page returned 404 when fetched directly. — [Decipher guide](https://getdecipher.com/blog/how-to-debug-playwright-tests-with-claude-code-2026)
- **[Evidence – vendor docs]** BrowserStack:
  - Self-heal must be enabled (`selfHeal: true`) and requires the Automate Pro plan with BrowserStack AI enabled.
  - It reports healed locators per build.
  - Healed locators can be applied to test files through BrowserStack's MCP server, and SDK users can raise a GitHub PR from the report.
  - The documentation page is Selenium-centric and does not mention Playwright.
  — [BrowserStack Self-Healing docs](https://www.browserstack.com/docs/automate/selenium/self-healing)
- **[Vendor claim]** BrowserStack says its Self-Healing Agent (launched November 2025) reduced automation build failures by 40%. No methodology is published. — [Yahoo Finance syndicated release](https://finance.yahoo.com/news/browserstack-unveils-ai-powered-self-130000020.html)
- **[Evidence – press]** Momentic raised a $15M Series A in November 2025, led by Standard Capital with Dropbox Ventures. It reports more than 200M steps per month and customers including Notion, Quora, Webflow and Xero. These are self-reported traction figures. — [TechCrunch](https://techcrunch.com/2025/11/24/momentic-raises-15m-to-automate-software-testing)
- **[Evidence – OSS]** Healenium (Apache-2.0) already offers DOM-similarity runtime healing for Selenium for free, plus an IDE plugin (hlm-idea) for updating locators in code. — [healenium-web](https://github.com/healenium/healenium-web)
- **[Practitioner]** An open-source Playwright healing tool that proposes locator fixes as a diff, applies only approved fixes and re-runs specs was recruiting testers on Ministry of Testing. The "PR bot that proposes locator fixes" space already has free OSS entrants. — [Ministry of Testing thread](https://club.ministryoftesting.com/t/looking-for-5-testers-open-source-self-healing-tool-for-broken-playwright-locators/87557)
- **[Evidence – research]** Non-LLM relocalization algorithms (Similo family) are published, with replication packages implied by the benchmark work. The core matching IP is not proprietary. — [Kluge & Stocco](https://arxiv.org/html/2505.16424v1)

### Inferences
- **[Opinion] Q31 six-month test.** Every listed blueprint capability (fingerprints, similarity scoring, registry, PR proposals, AI fallback) has a public algorithm, an OSS analogue, or a funded vendor shipping it. BrowserStack already has PR and MCP propagation. GitHub has one-click CI test fixing on every paid plan. The feature set fails the copy test.
- **[Opinion] Q78 / Q85.** Following Q85's advice not to compete on scale, the remaining differentiators for a Germany-based solo founder are:
  1. **Self-hosted, no DOM exfiltration, EU-resident** operation for regulated buyers (banks, insurers, public sector, automotive) who cannot send DOMs or screenshots to US clouds (Q43, Q82).
  2. **Published, independently reproducible precision**: a false-repair rate on an open mutation and ReproBreak-style benchmark (Q95: publish accuracy with method). No vendor found publishes this.
  3. **Workflow depth**: an audit trail, a versioned registry and approval records suitable for regulated QA evidence (Q54: trust and compliance as features).

  Even these are copyable by BrowserStack or Katalon (both offer enterprise or on-prem options) or replicable with Claude Code using a local model. The moat is thin and mostly about trust and service, not technology.
- **[Opinion] Q88 (build vs buy) from the buyer's side.** For most teams, Copilot or Claude Code plus Playwright Healer is the cheap "buy" option they already pay for. A one-time €7,500 source licence plus integration has to beat a near-zero marginal cost alternative. That is plausible only where agents are disallowed (data policy) or demonstrably unsafe (wrong fixes).
- **[Opinion]** Coding-agent repair shifts the market from "runtime healing" to "reviewable code fixes". That weakens the blueprint's same-run healing and registry indirection, because most teams want the source to remain the truth, and makes the review and verification layer the scarce asset.

### Gaps
- No data on how often Copilot, Claude Code or Healer test fixes are wrong (assertion weakening, `waitForTimeout` insertion, wrong-element selectors). This is a notable research and market gap, and possibly an opportunity.
- Whether BrowserStack's self-heal supports Playwright at runtime was not confirmed. The fetched page covered Selenium only.
- Adoption figures for Playwright Test Agents, such as how many repos contain `playwright-test-healer` agent files, were not found.
- Current Momentic, BrowserStack and Katalon pricing was not re-verified in this pass.

---

## 4. Q10 / Q63 lens: north-star and guardrail metrics, and how vendors measure healing success

### Takeaway
Vendors mostly report activity or volume metrics (heals performed, build failures reduced, cache-hit rate), not correctness. Research reports exact-match relocalization rates. A credible product should take an outcome north star (maintenance effort and time-to-green per UI change) and pair it with a hard precision guardrail (false-repair rate), following Q10's rule to measure the user outcome, not the model output.

### Cited Findings
- **[Vendor claim]** BrowserStack headlines a 40% reduction in build failures and an unsourced 15 minutes per broken locator. Its product surfaces healed-locator reports, AI-icon marking of healed builds, Build Insights widgets and a REST API for self-healing data. No precision metric is described. — [BrowserStack docs](https://www.browserstack.com/docs/automate/selenium/self-healing); [PureAI coverage](https://pureai.com/blogs/the-pure-ai-blog/2025/11/browserstack-launches-ai-self-healing-agent.aspx)
- **[Vendor claim, via blueprint]** Momentic reports a cache-hit rate above 95% and about 300 ms cached steps versus more than 5 s uncached. It documents false cache hits and misses but gives no rate. This was not re-verified in this pass. — [Momentic blog](https://momentic.ai/blog/teaching-browser-agents-user-intent)
- **[Evidence – vendor docs]** mabl surfaces auto-heal "insights" for steps that healed in passing tests, so heals can be reviewed. Wrong heals are corrected by rolling back attributes or retraining the step, and auto-heal can be disabled per step. — [mabl Help: Reviewing auto-heals](https://help.mabl.com/hc/en-us/articles/19078598947092-Reviewing-auto-heals) (seen via search snippet; a related mabl page returned 403)
- **[Evidence – vendor docs]** Katalon measures through an Approve/Discard decision per proposed locator in Self-Healing Insights, with screenshot previews. This yields an implicit acceptance rate. — [Katalon docs](https://docs.katalon.com/katalon-studio/maintain-tests/self-healing-tests-in-katalon-studio)
- **[Evidence – research]** Academic relocalization work uses exact-match metrics on broken-locator subsets. Similo scored 79.6% on the original benchmark and 95.8% on the extended one, against a Tag+Text baseline of about 82%. — [Kluge & Stocco](https://arxiv.org/html/2505.16424v1)
- **[Unverified vendor marketing]** Healing success rates quoted in competitor comparison blogs (mabl 80–85%, Testim 85–90%, "95% self-healing accuracy", "78% of locators repaired") have no methodology. — [Bug0](https://bug0.com/blog/self-healing-tests-real-vs-fake-2026); [Shiplight comparison](https://www.shiplight.ai/blog/best-self-healing-test-automation-tools)
- **[Notes framework]** Q10 says to measure the user outcome, not the model output, and to avoid counting "number of AI queries". Q63 recommends a composite scorecard of automated and human-reviewed metrics. Q68 lists acceptance rate and post-edit rate. Q72 lists override rate and cost per task. — /Users/gaurav/Downloads/AI_Product_Sense_100_QA_Notes.txt

### Inferences
- **[Opinion] Proposed north star:** engineer-minutes spent on locator-caused test maintenance per 100 tests per month. A companion metric is median time-to-green after a UI-only change. Both are measured against the customer's *current* baseline, which today may include Copilot or Healer (Q24).
- **[Opinion] Guardrail metrics (must not regress):**
  1. **False-repair rate**: wrong-element or false-pass heals divided by all heals, measured by sampled human audit and benchmark negative cases. Treat any non-zero rate on critical flows as a launch blocker.
  2. **Assertion-integrity rate**: share of heals that changed any assertion, wait or expected value. The target is 0 by design.
  3. **Escaped defects attributable to heals.**
  4. **Revert rate** of accepted heals within 30 days.
  5. **CI overhead**: added p50 and p95 run time from preflight scanning and healing.
  6. **LLM cost per heal** and share of heals needing AI.
- **[Opinion] Input and diagnostic metrics:**
  - Recall on locator-only breaks.
  - Proposal acceptance rate (Katalon-style approve/discard, comparable to the Copilot acceptance metric in Q10).
  - Human intervention rate (Q72 override rate).
  - Failure-classification accuracy (locator vs timing vs product change, using the Romano taxonomy).
- **[Opinion]** Publishing false-repair rate with method is itself a differentiator (Q95), since no incumbent found does so.

### Gaps
- No vendor or independent source found that defines or reports a false-repair or false-pass rate for healing.
- No benchmark found for the time a reviewer needs to approve an AI-proposed locator fix. That time is the real cost of the "approval-required" mode.

---

## 5. Q51 / Q62 / Q91 lens: is "report-only → approval-required → automatic" consistent with best practice and vendor defaults?

### Takeaway
The ladder matches Q62 (climb the automation spectrum as trust is earned) and Q51 (shadow mode for high stakes). Industry practice, however, has converged on a split. Healing is applied automatically in-run (opt-in), while persistent source changes go through human review: approve or discard, a PR, or "tag you for review". Report-only is best used as a pilot and evaluation instrument (shadow mode), not as the long-term product default.

### Cited Findings
- **[Evidence – vendor docs]** BrowserStack self-heal is opt-in (`selfHeal: true`) on the Automate Pro plan. It heals at runtime and then reports. Persisting changes is a separate step via a GitHub PR or the MCP server. `findElements` healing is in beta and off even when self-heal is on. — [BrowserStack docs](https://www.browserstack.com/docs/automate/selenium/self-healing)
- **[Evidence – vendor docs, partly conflicting]** Katalon heals during execution. Replacement locators must be Approved to become the default, otherwise they are Discarded. Katalon blogs say self-healing is enabled by default for web projects, but a forum user reported it off in a new project on v8.1.0. — [Katalon docs](https://docs.katalon.com/katalon-studio/maintain-tests/self-healing-tests-in-katalon-studio); [Katalon forum](https://forum.katalon.com/t/can-we-disable-self-healing-for-good/57590)
- **[Evidence – vendor docs]** mabl auto-heals in-run and surfaces the heals as reviewable insights, with rollback and per-step disable. — [mabl Help](https://help.mabl.com/hc/en-us/articles/19078598947092-Reviewing-auto-heals)
- **[Evidence – OSS docs]** Healenium's sample config has healing on (`heal-enabled = true`) with a 0.5 score cap, and code updates go through an IDE plugin. — [healenium-web](https://github.com/healenium/healenium-web)
- **[Evidence – GitHub changelog]** Copilot's "Fix with Copilot" pushes a fix to the branch and tags the human for review. An administrator must first enable the cloud agent. — [GitHub changelog 2026-05-18](https://github.blog/changelog/2026-05-18-one-click-fixes-for-failing-actions-with-copilot-cloud-agent/)
- **[Evidence – official docs]** Playwright Healer patches tests and re-runs them in the developer's agent loop. The review sits in the developer's normal code-change flow. — [Playwright Test Agents](https://playwright.dev/docs/test-agents)
- **[Practitioner]** The OSS Playwright healer on Ministry of Testing deliberately applies only approved diffs, then re-runs. — [Ministry of Testing](https://club.ministryoftesting.com/t/looking-for-5-testers-open-source-self-healing-tool-for-broken-playwright-locators/87557)
- **[Notes framework]** Q62 describes a spectrum (none, assist, recommend-with-confirm, act-with-review/undo, autonomous), where higher stakes call for a lower level. Q51 says shadow mode carries zero user risk but produces no behavioural signal. Q91 lists triggers for human review (low confidence, high-stakes action, unusual input) and warns about rubber-stamping. — /Users/gaurav/Downloads/AI_Product_Sense_100_QA_Notes.txt

### Inferences
- **[Opinion]** Recommended mapping:
  - **Report-only** = shadow mode, used in pilots to measure precision and recall against what humans actually fixed (Q51). This is the right Phase 0/1 instrument.
  - **Approval-required** = product default, matching Katalon, BrowserStack's PR flow and Copilot's "tag for review".
  - **Automatic** only for a narrow, pre-declared class: non-mutating interaction steps with an identical role and name or test-id match, a high score margin and a passing downstream assertion. It must be auto-reverted if a later run disagrees.
- **[Opinion] (Q91)** The rubber-stamping risk is real. If approval-required produces many low-value prompts, reviewers will click Approve reflexively. The review UI should show before and after screenshots, the role and name diff, the second-best candidate and the margin (Katalon shows screenshots), and should batch trivial changes.
- **[Opinion]** The blueprint's same-run healing (continue the test after a heal) is industry-standard in-run behaviour. It must still mark the run as "healed, needs review" rather than plain green, so the signal is not lost.

### Gaps
- Exact current default state (on or off) for mabl and Testim auto-heal was not confirmed. mabl documentation was partly blocked (403).
- No empirical study found on reviewer behaviour (approval rates, rubber-stamping) for healing proposals.

---

## 6. Q11 / Phase 0 lens: customer-discovery questions and cheap validation experiments

### Takeaway
A peer-reviewed-style dataset and method now exists for mining locator changes in open-source Playwright and Cypress repositories (ReproBreak, May 2026). The founder can therefore measure locator-churn frequency cheaply before building anything. Pairing this with a concierge pilot, in which the founder heals by hand for design partners using Claude Code and Playwright Healer, would test both demand and the free-agent baseline.

### Cited Findings
- **[Evidence – dataset paper]** ReproBreak (de Moura, Adamietz, Mehboob, Noller; arXiv, 12 May 2026):
  - **Corpus:** started from the E2EGit dataset (472 projects) and filtered to 359 Cypress and Playwright repos (189 Playwright, 154 Cypress, 16 both).
  - **Method:** a Python regex pipeline. It finds test files, maps them to commits via `git log`, diffs hunks, and labels a "locator change" when a locator removal and addition sit on consecutive lines. Multi-line selectors are missed.
  - **Results:** 9,572 locator changes across 211 of 359 repos (58.7%). Playwright: 4,186 changes in 111 of 189 repos.
  - **Validation:** re-running tests in the top 4 projects (including microsoft/playwright and nasa/openmct) showed that 449 of 580 validated changes (77.4%) were true breaks and 131 were non-breaking. The break share ranged from 54.5% to 95.6% by project.
  - **Limitations:** no per-commit or per-time-period rates, and no breakdown by locator type.
  — [ReproBreak abstract](https://arxiv.org/abs/2605.12158); [ReproBreak full HTML](https://arxiv.org/html/2605.12158v2)
- **[Evidence – dataset paper, citing prior Selenium work]** ReproBreak cites prior findings that up to 75% of test files need locator updates within nine commits, and that fragile locators account for more than 70% of observed test failures (Selenium context). — [ReproBreak](https://www.emergentmind.com/papers/2605.12158)
- **[Evidence – benchmark]** Kluge and Stocco provide a 10,376-pair relocalization benchmark usable as a no-build comparison baseline. — [arXiv 2505.16424](https://arxiv.org/html/2505.16424v1)
- **[Evidence – taxonomy]** Romano et al.'s root-cause and fix taxonomy (async wait, environment, runner API, script logic) can be reused to classify a design partner's historical CI failures. — [Romano et al.](https://arxiv.org/html/2103.02669v1)
- **[Evidence – OSS tooling]** QA Guardian's playwright-score (AI-free, wraps eslint-plugin-playwright, with a public reproduction script claimed) can audit a prospect's suite for raw-locator share in minutes. — [QA Guardian](https://qaguardian.com/blog/playwright-test-quality-2026)
- **[Notes framework]** Q11 asks whether the pain is real and frequent, what "good enough" is, what happens when the system is wrong, and build or buy. Q50 suggests shadow mode to gather prospective data. Q24 asks for baselines. — /Users/gaurav/Downloads/AI_Product_Sense_100_QA_Notes.txt

### Inferences
- **[Opinion] Cheap experiments (about 2–6 weeks, no product code):**
  1. **Git-history mining (desk study).** Re-run the ReproBreak heuristic on 50–100 active Playwright repos and normalise to locator changes per month per 100 tests. Split by locator type (role, test-id, CSS, XPath) and by whether the same commit also touched app source, to separate "test-only maintenance" from co-changed features. The question it answers is whether locator churn is frequent enough to buy a product for, and whether role or test-id suites churn less.
  2. **Agent-baseline replay.** Take the 449 ReproBreak breaks. Ask Playwright Healer and Copilot or Claude Code to fix each one. Score correct fixes, wrong-element fixes and assertion-weakening fixes. If the agents are about 90% or more correct with zero false passes, the core thesis is largely dead. If they make silent errors, that becomes the wedge (see section 7, Wedge F).
  3. **Similo baseline.** Run a published non-LLM relocalization approach on the same breaks to see what deterministic matching achieves.
  4. **Concierge pilot (Q11, Q50).** With 3–5 design partners, triage every red CI run for 4 weeks by hand: classify the cause, fix locator-only breaks using free tools, and log minutes spent and wrong fixes avoided. Then ask for a paid commitment, such as a €500–€1,500 PoC from the blueprint's hypothesis table.
  5. **Shadow-mode prototype** (only if steps 1–4 are positive). Log the heals the product *would* make and compare them with the fixes humans and agents actually committed.
- **[Opinion] Customer-discovery questions (Q11):**
  - How many CI test failures per month do you see, and what share are locator-only versus timing, data, environment or real defects? Show me the last 20.
  - What locator policy do you enforce? (getByRole, test-id, eslint rules?) What share of locators are raw CSS or XPath?
  - Do you already use Copilot, Claude Code, Cursor or Playwright Healer to fix tests? How long does review take, and have they ever produced a wrong fix that passed?
  - Has a healed or "fixed" test ever hidden a production bug? What happened?
  - Are you allowed to send DOM, screenshots or traces to US LLM APIs? Who decides?
  - Who owns the test-maintenance budget, and what would you stop paying for to fund this?
  - Would you accept tests referring to logical keys in a registry, or must selectors stay in source?
  - What would a "green but wrong" incident cost you? (This sets the Q7 operating point.)
- **[Opinion]** A key kill signal: design partners with role or test-id-first suites report fewer than a handful of locator-only breaks per month, or say Copilot or Healer already handles them acceptably.

### Gaps
- ReproBreak gives no time-normalised frequency, so "how often per team per month" remains unknown and has to come from experiment 1.
- No public study found that measures coding-agent accuracy on Playwright locator repair. Experiment 2 would be novel.
- The full ReproBreak methodology for filtering bot or refactor commits was not reviewed in detail.

---

## 7. Alternative positioning and wedges, with evidence and trade-offs

### Takeaway
Wedges near "prevent or migrate" (linting, codemods) are well-evidenced but heavily served by free tools. Wedges near "triage" (flake classification) are crowded by funded SaaS. The least-contested, evidence-supported opening is a **trust and verification layer for AI-generated test fixes**: independently checking Copilot, Healer or other healer outputs for wrong-element and assertion-weakening changes. It could be offered self-hosted and EU-friendly, or as OSS plus paid support.

### Cited Findings
- **Wedge A – Locator-quality linting or audit.**
  - eslint-plugin-playwright already has `no-raw-locators`, `prefer-native-locators` (auto-fix) and `no-restricted-locators`. — [npm](https://www.npmjs.com/package/eslint-plugin-playwright)
  - QA Guardian's free, AI-free scorer found 30.1% raw locators and 63% locator-related findings across 17 suites. — [QA Guardian](https://qaguardian.com/blog/playwright-test-quality-2026)
  - Biome also has Playwright lint rules. — [Biome rule](https://biomejs.dev/linter/rules/no-playwright-element-handle)
- **Wedge B – Brittle XPath/CSS → role or test-id migration (codemods or services).**
  - Leotta's cost data (0.60 h vs 3.05 h per release, ID vs XPath) supports the ROI of migration. — [arXiv 2505.16424](https://arxiv.org/html/2505.16424v1)
  - Hammoudi attributes the majority of breakages to attribute and structure locators. — [Morning Paper](https://blog.acolyer.org/2016/05/30/why-do-recordreplay-tests-of-web-applications-break/)
  - Counter-evidence: `prefer-native-locators` already auto-fixes simple cases, and Playwright codegen already prefers role, text and test id. — [Playwright Best Practices](https://playwright.dev/docs/best-practices)
- **Wedge C – CI flake triage and classification.**
  - Trunk Flaky Tests auto-quarantines flaky tests but not tests marked broken, with audit trails. — [Trunk docs](https://docs.trunk.io/flaky-tests/managing-detected-flaky-tests)
  - BuildPulse offers detection and quarantine. — [Atlassian Marketplace](https://marketplace.atlassian.com/apps/1234661/buildpulse-fix-flaky-tests-instantly-and-test-analytics)
  - Datadog Test Optimization and CircleCI compute flakiness. — [Mergify roundup](https://articles.mergify.com/how-to-get-rid-of-flaky-tests-lethal-tools/); [QASkills guide](https://qaskills.sh/blog/flaky-test-quarantine-test-impact-analysis-guide-2026)
  - Romano shows that async wait (45%), not selectors (6.8%), dominates UI flakiness. — [Romano et al.](https://arxiv.org/html/2103.02669v1)
- **Wedge D – PR bot that proposes locator fixes.** Direct competition:
  - Copilot "Fix with Copilot" on all paid plans. — [GitHub changelog](https://github.blog/changelog/2026-06-04-fix-with-copilot-for-failing-actions-now-in-pro-pro-and-max/)
  - BrowserStack PR from the self-healing report. — [BrowserStack docs](https://www.browserstack.com/docs/automate/selenium/self-healing)
  - Playwright Healer. — [Playwright](https://playwright.dev/docs/test-agents)
  - An OSS diff-and-approve Playwright healer. — [Ministry of Testing](https://club.ministryoftesting.com/t/looking-for-5-testers-open-source-self-healing-tool-for-broken-playwright-locators/87557)
- **Wedge E – "Healenium for Playwright" OSS plus paid support.** Healenium is Apache-2.0 and Selenium-oriented, which suggests a gap for a Playwright-native equivalent. — [healenium-web](https://github.com/healenium/healenium-web). The blueprint notes that the Healenium Selenium proxy is not a drop-in for the Playwright Node API (blueprint §5.2).
- **Wedge F – Independent verification of AI test fixes ("trust layer").**
  - Practitioners argue that healing needs an independent check, or failures become invisible. — [Bug0](https://bug0.com/blog/self-healing-tests-real-vs-fake-2026)
  - Others argue it needs outcome-focused assertions. — [SD Times](https://sdtimes.com/test/self-healing-tests-dont-solve-the-real-problem/)
  - Coding agents tend toward quick fixes such as `waitForTimeout` or selector swaps unless told to diagnose first (search-snippet evidence). — [Decipher](https://getdecipher.com/blog/how-to-debug-playwright-tests-with-claude-code-2026)
  - No vendor publishes a false-repair rate (see section 4 Gaps).

### Inferences
- **[Opinion] Trade-offs per wedge:**
  - **A (Lint/audit).** Pros: deterministic, cheap to build, a perfect lead-generation tool, and directly addresses the 30% raw-locator gap. Cons: free OSS competition means near-zero willingness to pay. Best treated as a free top-of-funnel tool, not the product.
  - **B (Migration).** Pros: one-off, clear ROI story with Leotta-style cost data, fits the blueprint's services pricing (€2k–€15k integrations), and suits Selenium→Playwright migrations at German Mittelstand or enterprise accounts. Cons: coding agents increasingly do bulk refactors, it is project revenue rather than recurring, and it is hard to scale as a solo founder.
  - **C (Flake triage).** Pros: a bigger pain, since timing dominates flakiness. Cons: crowded with funded SaaS (Trunk, Datadog, BuildPulse, Currents-type tools), needs hosted data, and conflicts with the self-hosted thesis.
  - **D (PR bot).** Cons: head-on with GitHub's bundled feature and Playwright's free Healer. Viable only if it is measurably more precise and auditable.
  - **E (OSS + support).** Pros: distribution, credibility and EU self-hosting appeal. Cons: slow monetisation, support burden for a solo founder, and Playwright or Microsoft could absorb the idea into core.
  - **F (Verification/trust layer).** Pros: complements rather than competes with Copilot and Healer ("let agents fix, we verify"), aligns with Q7 precision, Q28/Q95 trust and Q31 proprietary-eval-data moats, and reuses the blueprint's mutation benchmark and postcondition validator, its most original parts. Cons: an unproven market, buyers may assume agents are "good enough", and it needs evidence from Phase 0 experiment 2 that agents make silent errors.
- **[Opinion]** The most defensible combined position: **an OSS Playwright locator auditor and deterministic healer (A + E) as a free funnel, plus a paid, self-hosted "fix verifier and audit trail" (F) for regulated EU teams, plus migration services (B) for cash flow.** This drops preflight DOM scanning and the runtime AI fallback from the MVP.

### Gaps
- No pricing or willingness-to-pay data found for linting, migration or verification tools in the Playwright niche.
- No evidence found of buyers explicitly asking to verify AI-generated test fixes. This is hypothetical demand to test in discovery.

---

## 8. Go / no-go assessment framework, and what evidence would flip the decision

### Takeaway
**[Opinion, evidence-informed]** On current evidence, the blueprint as written (preflight DOM reconciliation + runtime healing + AI fallback + registry, sold as a €7,500 source licence) is a **conditional no-go**. Deterministic baselines handle most cases, coding agents now fix failing tests in one click, funded vendors bundle healing, and no moat survives the six-month test. A **go** is justified only for a narrowed wedge, and only if Phase 0 shows (a) frequent locator-only breaks even in modern suites, (b) silent errors in agent fixes, and (c) buyers who cannot use cloud agents.

### Cited Findings
- **[Evidence]** Strength of the deterministic baseline: non-LLM relocalization reached 95.8–98.8%. — [Kluge & Stocco](https://arxiv.org/html/2505.16424v1). Playwright's role, text and test-id priority. — [Playwright](https://playwright.dev/docs/best-practices)
- **[Evidence]** Strength of the coding-agent baseline: Copilot coding agent has Playwright MCP by default — [GitHub changelog 2025-07-02](https://github.blog/changelog/2025-07-02-copilot-coding-agent-now-has-its-own-web-browser/). One-click Fix with Copilot for failing Actions — [GitHub changelog 2026-05-18](https://github.blog/changelog/2026-05-18-one-click-fixes-for-failing-actions-with-copilot-cloud-agent/). Playwright Healer — [Playwright](https://playwright.dev/docs/test-agents)
- **[Evidence]** Problem frequency: locator changes appear in 58.7% of 359 Playwright and Cypress repos, and 77.4% of validated changes in four projects were true breaks. — [ReproBreak](https://arxiv.org/html/2605.12158v2)
- **[Evidence – press]** Funded competition: Momentic's $15M Series A. — [TechCrunch](https://techcrunch.com/2025/11/24/momentic-raises-15m-to-automate-software-testing). BrowserStack Self-Healing Agent (vendor claim of 40%). — [Yahoo Finance](https://finance.yahoo.com/news/browserstack-unveils-ai-powered-self-130000020.html)
- **[Practitioner]** Scepticism about silent healing, and a preference for locator strategy. — [Ministry of Testing](https://club.ministryoftesting.com/t/self-healing-tests-in-web-automation-anyone-using-them-successfully-with-webdriverio-or-playwright/85018); [Bug0](https://bug0.com/blog/self-healing-tests-real-vs-fake-2026)

### Inferences
- **[Opinion] Go/no-go scorecard** (adapted from Q80's portfolio scoring and Q11's checklist). Score each item 1–5 after Phase 0.

  | Criterion | Kill if… | Go if… | Evidence source |
  |---|---|---|---|
  | Pain frequency (Q11) | <5 locator-only breaks/month per 1,000 tests in role/test-id suites | ≥20/month, with >1 h engineer time each including review | Experiment 1 (git mining) and concierge logs |
  | Baseline gap (Q24) | Copilot/Healer/Similo fix ≥90% with no silent errors | Agents produce ≥5% wrong-element or assertion-weakening fixes, or are disallowed by policy | Experiment 2 (agent replay on ReproBreak) |
  | Cost of error (Q7) | Customers tolerate occasional false greens | Customers state a high cost for "green but wrong" (regulated, safety, finance) | Discovery interviews |
  | Moat (Q31/Q78) | No customer cares about self-hosting or published precision | ≥3 EU-regulated prospects require no-DOM-exfiltration and audit evidence | Discovery interviews |
  | Willingness to pay (Q70/Q92) | No one pays for a €500–€1,500 PoC | ≥2 paid PoCs and 1 LOI for licence plus maintenance | Concierge pilot |
  | Feasibility (Q13) | Benchmark false-repair rate cannot reach ~0 at useful recall | ≥50% recall with zero false passes on negative cases | Mutation benchmark + ReproBreak |
  | Platform risk (Q71/Q86) | Playwright or GitHub announce verified-fix or locator-registry features | Incumbents stay focused on "make it green" | Monthly tech watch |

- **[Opinion] Evidence that would flip toward GO:**
  - A measured silent-error rate in agent fixes (for example, Healer or Copilot weakening assertions or picking wrong elements in ≥5–10% of ReproBreak cases).
  - EU-regulated buyers who explicitly ban sending DOMs or traces to US LLMs and lack internal capacity.
  - Design partners paying for a concierge service.
  - Mining showing that even role or test-id suites churn frequently because accessible names and labels change.
- **[Opinion] Evidence that would confirm NO-GO:**
  - Agents fix locator breaks correctly in nearly all cases with fast human review.
  - Partners' failures are dominated by timing, data or environment (consistent with Romano's 45% async wait), not locators.
  - Prospects already enforce eslint role/test-id rules and report minimal churn.
  - Pricing interviews anchor to "it's included in Copilot".
- **[Opinion] Re-scoping if GO:** drop preflight state scanning and the LLM fallback from the MVP (cost and scope risk; blueprint §8.3, §20). Lead with the independent mutation and ReproBreak benchmark plus a verifier for agent or healer fixes, delivered self-hosted, with OSS deterministic matching. Keep the €7,500 one-time licence only as an enterprise option. Q92 suggests recurring maintenance or support is needed to fund compatibility with Playwright's frequent releases (agent definitions must be regenerated on every Playwright update, per the Playwright docs).
- **[Opinion] Germany-specific:** the EU, self-hosting and GDPR angle (Q43, Q82, Q90) is the founder's most credible non-technical edge. It should be validated explicitly, not assumed.

### Gaps
- All thresholds in the scorecard are suggested decision rules, not sourced industry benchmarks.
- Whether the EU AI Act imposes any obligations on test-automation tooling was not researched. It is likely minimal-risk, but this is unverified.
- Current competitor pricing (BrowserStack Automate Pro, Katalon, Momentic, mabl) was not re-verified, so the price-gap analysis versus the €7,500 licence remains open.
