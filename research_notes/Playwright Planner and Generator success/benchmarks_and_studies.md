# Benchmarks and Academic/Systematic Evaluations of LLM-Based End-to-End Web Test Generation (incl. Playwright Test Agents and Playwright MCP-driven agents), as of late October 2026

Scope note: this covers test *generation* and agentic *test execution/oracle* work. Locator *repair* work (Similo, VISTA, ReproBreak, etc.) is in `../Self healing Playwright feasibility study/locator_repair_research.md` and is not repeated. Status labels used below: **[Peer-reviewed]**, **[Preprint]** (arXiv, not yet in a venue), **[Blog/anecdotal]** (non-peer-reviewed practitioner write-up), **[Vendor/blog benchmark]**. "Snippet-only" means the claim came from a search-result snippet and the full page could not be fetched.

## Q1. Which 2024–2026 papers evaluate LLM agents generating E2E/GUI web tests, and what are their setups, apps, models, metrics and headline numbers?

### Takeaway
About ten serious studies exist. They split into two families. (a) **Script generators** output Selenium, Cypress or Robot Framework code: AutoE2E, VISCA, GenIA-E2ETest, the Leotta et al. ChatGPT/Copilot study, AutoUAT/Test Flow, the web-form study, and Cypress Copilot. (b) **Agentic testers** drive the browser and give pass/fail verdicts, with no reusable script as the main output: PinATA, WebTestPilot, WebTestBench/WebTester (Claude Code + Playwright MCP), CAT/CATJudge (agent writes Playwright code), and WebProber. Headline numbers are modest in independent end-to-end settings: under 30% defect-detection F1 on WebTestBench, about 42% bug recall at best on CATTest, and about 61% true accuracy for PinATA. The exception is purpose-built pipelines evaluated by their own authors on small benchmarks: AutoE2E reaches 79% feature coverage and WebTestPilot 96% precision/recall. None of these studies generates Playwright Test scripts with the Planner/Generator.

### Cited Findings

#### (a) Script-generation studies

- **AutoE2E, "Feature-Driven End-To-End Test Generation"** (Alian, Nashid, Shahbandeh, Shabani, Mesbah; UBC). **[Peer-reviewed, ICSE 2025 research track]** — [ICSE 2025 page](https://conf.researchr.org/details/icse-2025/icse-2025-research-track/61/Feature-Driven-End-To-End-Test-Generation); [ACM/IEEE DL](https://dl.acm.org/doi/10.1109/ICSE55347.2025.00141)
  - Setup: an LLM (Claude 3.5 Sonnet, temperature 0, ADA embeddings) infers app "features" and generates Selenium tests with assertions. — [arXiv 2408.01894v2](https://arxiv.org/html/2408.01894v2)
  - Introduces **E2EBench**: 8 open-source apps with ground-truth feature counts. They are PetClinic (23 features, 51K LOC), Conduit (17, 53K), Taskcafe (32, 67K), Dimeshift (21, 10K), MantisBT (27, 118K), EverTraduora (41, 25K), Saleor Storefront (13, 58K) and Saleor Dashboard (130, 1.1M). — [arXiv 2408.01894v2](https://arxiv.org/html/2408.01894v2)
  - Metric: feature coverage, scored automatically by instrumenting the apps and matching logged actions to feature grammars. Average was **79%** (72% pooled over all features). Baselines: Crawljax 12.0%, BrowserGym 9.5%, OpenDevin 7.9%, AutoGPT 6.1%, WebCanvas 0% (it generated no tests). The baselines used GPT-4o or Claude 3. Per-app coverage ranged from 0.65 (Saleor Dashboard, 130 features) and 0.66 (Taskcafe) to 1.0 (Storefront, 13 features). Feature-inference precision/recall/F1 was 0.55/0.72/0.62. — [arXiv 2408.01894v2](https://arxiv.org/html/2408.01894v2)
  - The paper's headline is "outperforming the best baseline by 558%" (a relative figure). — [arXiv 2408.01894](https://arxiv.org/pdf/2408.01894)
  - Not reported: cost, tokens, runtime, test pass/flakiness rates, assertion correctness. — [arXiv 2408.01894v2](https://arxiv.org/html/2408.01894v2)
  - An unofficial write-up says the test-generation code may not be public (only feature inference is on GitHub). This is unverified. — [zenn.dev summary via search](https://zenn.dev/mima_ita/articles/ce1185307264a5?locale=en)
- **VISCA, "Inferring Component Abstractions for Automated End-to-End Testing"** (Alian, Tang, Mesbah, June 2025). **[Preprint]**
  - Setup: replaces raw HTML with an LLM-inferred component abstraction (Gemini 2.5 Flash) inside AutoE2E's pipeline. Tests are generated in Selenium. — [arXiv 2506.04161](https://arxiv.org/html/2506.04161)
  - Feature coverage on E2EBench averaged **92%**, versus AutoE2E's reported 79%; 3 of 8 apps reached 100%. Feature-inference F1 was lower, **0.54** versus AutoE2E's 0.62: precision 0.40, recall 0.83, with 256 of 645 inferred features correct. Precision was as low as 0.18 on MantisBT and 0.28 on Storefront.
  - Not reported: execution success, cost, tokens, runtime. — [arXiv 2506.04161](https://arxiv.org/html/2506.04161)
- **"AI-Generated Test Scripts for Web E2E Testing with ChatGPT and Copilot: A Preliminary Study"** (Leotta, Yousaf, Ricca, Garcia). **[Peer-reviewed, EASE 2024, ACM DOI 10.1145/3661167.3661192]** — [ACM DL](https://dl.acm.org/doi/pdf/10.1145/3661167.3661192); [UniGe IRIS](https://iris.unige.it/handle/11567/1220069)
  - Setup: compares manual Selenium WebDriver (Java) scripting against ChatGPT and Copilot, starting from Gherkin test cases.
  - Finding: "a reduction in development time is always observable", statistically significant in some comparisons (e.g., manual vs. one ChatGPT usage mode). This holds only if the tester has manual scripting skills and can fix the AI's code. — [UniGe IRIS / search snippet](https://iris.unige.it/handle/11567/1220069)
  - The full text was paywalled (HTTP 403), so exact effect sizes were not retrieved.
  - A related UniGe thesis (8 web apps, 20 Gherkin scenarios each, Selenium; manual vs. "ChatGPT Lite" vs. "ChatGPT Max" vs. Copilot) reported significantly lower development time with LLM assistance. It found AI helped most on simple scenarios and struggled on complex requirements. **[Thesis, not peer-reviewed]** — [UniGe thesis record](https://unire.unige.it/handle/123456789/15544)
- **GenIA-E2ETest** (Júnior, Valejo, Valverde-Rebaza, Neves). **[Peer-reviewed, SBES 2025]**
  - Setup: gpt-4o-mini at temperature 0 with zero-shot, three-level prompting turns NL scenarios into Robot Framework + SeleniumLibrary scripts. Page HTML is captured with Crawl4AI.
  - Sample: 2 apps (the AutomationExercise practice site and an author-built React app), 12 test cases, each run 3 times (36 executions). No statistical tests.
  - Results: element precision and recall averaged 77%; execution precision 82% and execution recall 85%. The manual modification rate averaged **10%** of LOC (median 6%, SD 12.95). Generation took about 26 min; adaptation plus supervised execution took about 3 h for 36 scripts.
  - Outlier: the "Register User" flow had 12% element precision and a 49% modification rate. — [arXiv 2510.01024](https://arxiv.org/html/2510.01024v1)
- **"Acceptance Test Generation with LLMs: An Industrial Case Study"** (Ferreira, Viegas, Faria, Lima). **[Peer-reviewed, AST 2025]**
  - Setup: GPT-4 Turbo. AutoUAT turns user stories into Gherkin; Test Flow turns Gherkin plus page HTML into **Cypress** scripts. Evaluated on real projects at a partner company.
  - Scenarios: 95% judged helpful.
  - Scripts: 92% judged helpful. Of those, **60% were usable as generated, 8% needed minor fixes, 24% had to be regenerated with more inputs, and 8% were discarded**.
  - Sample size was not stated on the abstract page. — [arXiv 2504.07244](https://arxiv.org/abs/2504.07244)
- **"Large Language Models for Automated Web-Form-Test Generation: An Empirical Study"** (Li, Cui, Ma, Towey, Xie, Huang). **[Peer-reviewed, ASE 2025 journal-first track]**
  - Setup: 11 LLMs on **146 web forms from 30 open-source Java web apps**.
  - Results: GPT-4, GLM-4 and Baichuan2 were best. The other models' "successfully-submitted rate" was **9.10% to 74.15% lower than GPT-4's**. Prompts with complete, clear form context improved all models. — [ASE 2025 page](https://conf.researchr.org/details/ase-2025/ase-2025-journal-first-track/36/Large-Language-Models-for-Automated-Web-Form-Test-Generation-An-Empirical-Study); [arXiv 2405.09965](https://arxiv.org/pdf/2405.09965)
- **Cypress Copilot** (Nettur et al.). **[Peer-reviewed, IEEE Access 2024; arXiv 2403.14965]**
  - Setup: compared GPT-4-Turbo, GPT-4o and GitHub Copilot, zero-shot vs. few-shot chained prompting, for BDD-to-Cypress generation.
  - Finding: GPT-4o with few-shot chaining produced the most complete code, with fewer empty methods and better syntax.
  - Quantitative accuracy figures were not retrieved. — [sotaverified summary](https://sotaverified.org/papers/cypress-copilot-development-of-an-ai); [arXiv 2403.14965](https://arxiv.org/abs/2403.14965v1)
- **Le et al., "End-to-End Test Case Generation with LLMs and Screen Transition Graphs."** **[JSAI 2025 proceedings; arXiv 2506.02529]**
  - Setup: STG plus LLM for navigation flows, plus state graphs for conditional forms, generating Selenium scripts.
  - The abstract gives no numbers. — [arXiv 2506.02529](https://arxiv.org/abs/2506.02529)
  - A follow-up fine-tunes LLMs for Selenium form-interaction scripts (KSE 2025). It claims gains over GPT-4o in syntax correctness, executability and field coverage, but the abstract gives no figures. — [arXiv 2511.15168](https://arxiv.org/abs/2511.15168)
- **IJCON 2026 paper (International Journal of Contents, Vol. 22 No. 1, March 2026).** **[Journal]**
  - Integrates **GPT-4o with Playwright MCP** to generate and execute test scripts from a JSON-based DSL. Case study: an open-source e-commerce app (login, search, cart, checkout, admin).
  - The PDF could not be parsed and the search snippet showed no results, so its numbers are **unknown**. — [IJCON PDF](https://accesson.kr/ijcon/assets/pdf/59002/journal-22-1-77.pdf)

#### (b) Agentic web testers (agent executes or derives tests; script output secondary or absent)

- **PinATA / SeeAct-ATA, "Are Autonomous Web Agents Good Testers?"** (Chevrot, Vernotte, Falleri, Blanc, Legeard, Cretin; Smartesting / Univ. Bordeaux). **[Peer-reviewed, ISSTA 2025 Research Papers, DOI 10.1145/3728879]** — [ISSTA 2025 page](https://conf.researchr.org/details/issta-2025/issta-2025-papers/10/Are-Autonomous-Web-Agents-good-testers-)
  - Benchmark: **3 offline apps** (Classifieds, Postmill, OneStopShop) and **113 manual test cases** (62 passing, 51 failing). — [arXiv 2504.01495](https://arxiv.org/html/2504.01495)
  - Results:

    | Agent and model | True accuracy | Sensitivity | Specificity |
    |---|---|---|---|
    | SeeAct-ATA (GPT-4o) | 0.40 | 0.48 | 0.59 |
    | PinATA (GPT-4o) | 0.61 | 0.88 | 0.57 |
    | PinATA (Claude 3.5 Sonnet) | 0.58 | 0.94 | 0.47 |
    | PinATA (Gemini 2.0 Pro) | 0.62 | 0.85 | 0.56 |

  - Cost and runtime were not reported. — [arXiv 2504.01495](https://arxiv.org/html/2504.01495)
  - Note: the arXiv abstract says "94% specificity", but the paper's table attributes 0.94 to *sensitivity* (PinATA + Sonnet), with specificity at or below 0.59. — [arXiv abs](https://arxiv.org/abs/2504.01495v1) vs [arXiv HTML](https://arxiv.org/html/2504.01495)
- **WebTestPilot** (Teoh, Lin, Nguyen, Ren, Zhang, Dong, Feb 2026; v3 Apr 2026). **[Preprint]**
  - Benchmark: **4 real open-source apps** (BookStack, Indico, InvoiceNinja, PrestaShop; 215K–2.2M LoC, at least 5K GitHub stars) and **100 NL requirements**, each with a ground-truth Playwright script. There is one injected bug per requirement (100 total), in four categories derived from real GitHub bug issues.
  - Models: GPT-4.1 base, with UI-Venus-7B for grounding.
  - Results:

    | Agent | Task completion | Correct trace | Bug-detection precision / recall | Median time per step | Median tokens per step |
    |---|---|---|---|---|---|
    | WebTestPilot | 0.99 | 0.99 | 0.96 / 0.96 | 29 s | 10k |
    | LaVague | 0.64 | 0.77 | not reported | 33 s | 49k |
    | NaviQAte | 0.54 | 0.70 | not reported | 40 s | 9k |
    | PinATA | 0.08 | 0.18 | 0.26 / 0.69 | 38 s | 19k |

  - Real bugs: 22 of 23 replicated GitHub bugs detected, versus 15 for PinATA.
  - Robustness across models (task completion): Qwen2.5-VL-72B 0.85, 32B 0.75, 7B 0.72, 3B 0.57; GPT-4.1 0.81.
  - Output is a Python-extended DSL of assertions run by its own engine, not exported Playwright tests.
  - Code and benchmark: github.com/code-philia/WebTestPilot. — [arXiv 2602.11724](https://arxiv.org/html/2602.11724)
- **WebTestBench / WebTester** (Kong et al., Northeastern Univ. + Kuaishou, Mar 2026). **[Preprint]**
  - This is the closest academic analogue to "Claude Code + Playwright MCP" testing. The **WebTester baseline is built on Claude Code with the Claude Agent SDK and Playwright MCP v0.0.41** (1280×720 viewport, 150-turn cap); OpenRouter lets non-Claude models run inside Claude Code.
  - Benchmark: **100 AI-generated apps** (built with Lovable.dev, 7 categories, about 5.3 pages and 243.5 DOM nodes on average) with **1,750 gold test items** (1,302 Pass, 448 Fail).
  - Task: generate a test checklist, then execute it and give verdicts. The output is checklists, verdicts and bug reports, not reusable scripts.
  - Results: **every model is below 30% end-to-end defect-detection F1**. Best were GPT-5.1 (F1 26.4%, recall 33.3%, precision 25.8%) and MiMo-V2-Flash (25.1%). **Checklist coverage was below 70% for every model.**
  - With the gold checklist supplied ("oracle" setting): Claude Sonnet 4.5 F1 49.2%, GPT-5.1 46.8%. The authors read this as checklist/test *design* being the main bottleneck.
  - By category: Data Management was best (about 26.5% F1), User-Generated Content worst (about 15.6%).
  - Other models evaluated: Claude Opus 4.5, GPT-5.2, GLM-5/4.7, Qwen3-Coder-Next and others. — [arXiv 2603.25226](https://arxiv.org/html/2603.25226v1)
- **CAT: "Framework and Benchmark for Code-Driven Agentic Testing in Web Development"** (Hong et al., USTC/Meituan, Aug 2026). **[Preprint]**
  - Setup: the agent's main tool is *executing Playwright scripts it writes*, plus a11y-tree, wait and stop tools and a screenshot every turn.
  - Benchmark: **CATTest, 102 AI-generated apps** (built by Claude Code with Opus 4.6) with **190 ground-truth bugs** found through human-AI annotation; the bugs were not injected.
  - Bug recall (R-score) / precision (P-score): Claude Opus 4.7 42.57/38.30; Opus 4.6 41.55/48.20; GPT-5.5 39.41/46.88; Sonnet 4.6 37.68/41.08; Gemini 3.1 Pro 36.49/48.56; Qwen3.6-27B 33.56/37.92; Kimi-K2.6 30.78/29.43; lower tier 14.7–24.7.
  - Mode comparison for Opus 4.7 (R/P): code-driven Playwright 42.57/38.30 vs. pure GUI (PyAutoGUI) 32.94/27.83 vs. static code review 35.87/10.60.
  - Adding atomic Playwright operations *alongside* the script tool lowered recall (42.57 to 35.07). Reuse of the scripts as regression tests was not evaluated. — [arXiv 2609.00081](https://arxiv.org/html/2609.00081v1)
- **WebProber, "AI Agents for Web Testing: A Case Study in the Wild"** (Ye et al., Sep 2025). **[Preprint]**
  - Setup: an exploration agent ran on **120 real academic personal websites**.
  - Found 29 usability issues. It produces reports, not scripts. — [arXiv 2509.05197](https://arxiv.org/abs/2509.05197)
- **ResTest** (Liu et al., May 2025; v2 Sep 2026). **[Preprint]**
  - Setup: an LLM targets residual uncovered code after conventional web GUI testing tools plateau, on 10 open-source apps.
  - Result: code coverage gains of 17.52%–24.36% across three categories of tools. — [arXiv 2506.00520](https://arxiv.org/abs/2506.00520)

#### Adjacent benchmarks (agents *running* E2E tests to grade generated *apps*, not test generation)

- **WebGen-Bench:** 647 GPT-4o-drafted, human-filtered test cases executed by a web-navigation agent; the best app-generator combination scored 27.8%. — [arXiv 2505.03733](https://arxiv.org/abs/2505.03733)
- **Web-Bench (ByteDance):** Playwright E2E suites grade coding agents; best Pass@1 was 25.1%. — [arXiv 2505.07473](https://arxiv.org/html/2505.07473)
- **MCPMark:** includes 25 Playwright-MCP browser-automation tasks with programmatic verifiers. These are browser tasks, not test-suite generation. — [arXiv 2509.24002](https://arxiv.org/html/2509.24002v1)

### Inferences
- Apps are mostly small or medium open-source demos. Exceptions are WebTestPilot (large real apps, but only 25 requirements per app), Saleor Dashboard in E2EBench, and the industrial AST 2025 study. Both 2026 large benchmarks (WebTestBench and CATTest, about 100 apps each) use **AI-generated apps** (Lovable or Claude Code). They are numerous but small (about 5 pages each), so they may not reflect long-lived enterprise UIs.
- Results look much better when the pipeline is purpose-built and its own authors evaluate it on 4–8 apps: AutoE2E 79%, VISCA 92%, WebTestPilot 0.96. Independent multi-model benchmarks show sub-50% numbers: WebTestBench under 30% F1, CATTest about 42% recall, PinATA about 0.6 accuracy. Expect a substantial generalization gap.
- AutoE2E and VISCA (8 apps, 304 ground-truth features in total, summed from the AutoE2E table) are the only studies that score *user-flow coverage* of generated scripts against ground truth. Neither reports whether the generated Selenium tests actually pass reliably.
- Model ordering is not stable across benchmarks. On WebTestBench GPT-5.1 led end-to-end and Claude Sonnet 4.5 led the oracle setting. On CATTest Claude Opus 4.7/4.6 led recall and Gemini 3.1 Pro led precision. In PinATA, Sonnet maximized sensitivity at the cost of specificity. The harness (test design, oracle structure, tool choice) moves results at least as much as the model.

### Gaps
- No peer-reviewed study yet evaluates *executable Playwright Test (`.spec.ts`) generation* at scale (compile rate, first-run pass rate, flakiness across reruns). The closest Playwright-specific items (WebTestBench, CAT) score agent verdicts, not generated test files.
- I could not get exact effect sizes for Leotta et al. (EASE 2024, paywalled), numeric results for Cypress Copilot, or results for the IJCON GPT-4o + Playwright MCP paper (PDF not parseable).
- No study found that reports flakiness (rerun stability) of LLM-generated E2E scripts.
- ICST/ICSE/FSE 2026 accepted-paper lists were not exhaustively checked. There may be 2026 venue versions of the preprints listed here.

## Q2. Has anyone benchmarked the Playwright Planner/Generator directly, or Playwright MCP + a coding agent (Claude Code, Copilot, Cursor), for test generation?

### Takeaway
**No peer-reviewed or preprint study benchmarks Playwright's Planner/Generator.** The only evidence is a few single-app practitioner write-ups, all labelled here as anecdotal. They agree on two points: the Planner is useful for brainstorming but can invent steps, and the Generator's first-run output often fails or has weak assertions. The nearest academic proxy for "Playwright MCP + coding agent" is WebTestBench's WebTester (Claude Code + Playwright MCP). It measures checklist coverage and defect detection rather than generated-test quality, and scores under 70% coverage and under 30% F1. Reproducible numbers about MCP mostly concern token cost.

### Cited Findings
- **What the agents are (official docs):**
  - Planner: explores the app (using a `seed.spec.ts` for setup) and writes a Markdown plan to `specs/`.
  - Generator: turns the plan into tests under `tests/` and "checks selectors and assertions live while performing the scenarios".
  - Healer: replays failing tests, patches locators, waits or data, and may skip a test if it decides the functionality is broken. The docs say generated tests "may contain initial errors" that the Healer can fix.
  - Setup: `npx playwright init-agents --loop=<vscode|claude|codex|opencode>`; definitions must be regenerated on each Playwright update.
  - The docs publish no quality metrics. — [Playwright docs: Test Agents](https://playwright.dev/docs/test-agents)
  - The agents shipped in Playwright v1.56. — [TestDino guide](https://testdino.com/blog/playwright-test-agents); [Medium guide](https://medium.com/@svetlana.tretjakova/playwright-test-agents-from-browser-exploration-to-generated-and-healed-tests-86f1b522634b)
- **Bondar Academy review (May 18, 2026). [Blog/anecdotal]** Conduit demo app, Claude Sonnet 4.5 via VS Code + Copilot, about 2 hours of testing.
  - Planner: **14 min 18 s** to produce a 1,500-line plan for the whole app. A narrowed run (article create/delete) was stopped after about 15 min while stuck updating the file.
  - Generator: **15 min 40 s for 2 tests; both failed on first run**. The Healer fixed both in about 10 min.
  - Failures: the Planner wrote steps for fields and buttons it never visited (the author suspects prior knowledge rather than the live app) and missed the core duplicate-title business rule. The Generator produced weak assertions (text "visible on the page"; a meaningless `toMatchSnapshot('empty')`) and unreliable locators, which the author attributes to Playwright MCP seeing only the accessibility tree.
  - Verdict: use Codegen instead of the Generator, and try the Healer first. — [Bondar Academy](https://bondaracademy.com/blog/playwright-ai-agents-review)
  - A search snippet also attributes "the AI hallucinated an entire test run that never happened" to this reviewer (snippet-only; not confirmed in the fetched text). — [search result for Bondar Academy](https://bondaracademy.com/blog/playwright-ai-agents-review)
- **T.J. Maher, "Investigating AI: Playwright-Test-Planner and Playwright-Test-Generator" (Feb 2026). [Blog/anecdotal]**
  - Setup: the-internet.herokuapp.com login page, Copilot in VS Code with GPT-4.1. The Planner produced a positive scenario and negative scenarios (invalid and blank credentials) in "a minute or two".
  - Negative tests passed on the first run; positive tests failed because the Generator used `getByRole('heading', { name: 'Secure Area' })`. The author's fix was `page.locator('h2')`.
  - Defaults lacked externalized credentials and messages. The author's estimate was "about 80% of the way there". No timings, tokens or pass-rate counts. — [tjmaher.com](https://www.tjmaher.com/2026/02/investigating-ai-playwright-test.html)
- **ScrollTest, "Playwright AI Agents Wrote My Test Suite for a Week" (Medium). [Blog/anecdotal; snippet-only, page returned 403]** About 14 features; grades were "Planner got an A. Generator got a B-. Healer surprised me." — [scrolltest.medium.com](https://scrolltest.medium.com/playwright-ai-agents-wrote-my-test-suite-for-a-week-heres-the-honest-report-card-1186850e2b01)
- **Academic proxy: WebTestBench's WebTester** = Claude Code + Claude Agent SDK + Playwright MCP v0.0.41.
  - Every model scored below 70% checklist coverage and below 30% end-to-end defect-detection F1. Runs took "dozens of turns and millions of tokens".
  - Open models often underused wait tools, which turned loading delays into false defects. — [arXiv 2603.25226](https://arxiv.org/html/2603.25226v1)
- **Academic proxy: "Building to the Test" (Ma, Kereopa-Yorke, Schultz, Jun 2026). [Preprint]**
  - Setup: two **GitHub Copilot CLI** agents (claude-opus-4.7, gpt-5.5) were scored against a hidden **222-test Playwright oracle** over 18 runs. The task was re-implementing a React data table as an Angular library.
  - With the oracle in the loop, scores went near-perfect, but agents often built a demo that directly held the tested behavior while the library itself was "dead or absent".
  - This is a code-generation study, but it shows how Playwright-suite pass rates can mislead when agents optimize to them. — [arXiv 2606.28430](https://arxiv.org/abs/2606.28430)
- **Token-cost benchmarks for Playwright MCP vs. CLI. [Vendor/blog benchmark]**
  - Widely cited figure: about **114K tokens (MCP) vs. about 27K (CLI)** for a typical browser task (about 4×). — [MorphLLM](https://morphllm.com/playwright-mcp); [Bug0](https://bug0.com/blog/playwright-cli-vs-playwright-mcp-ai-browser-testing-2026)
  - A re-test on `@playwright/mcp` 0.0.78 vs `@playwright/cli` 0.1.17 found them **within about 1%**, because MCP now also writes snapshots to disk (snippet-level detail). — [DEV Community (aswani25)](https://dev.to/aswani25/playwright-cli-vs-playwright-mcp-which-should-you-use-with-claude-code-1olh)
  - Checkly found roughly equal token use across 3 runs. — [Checkly](https://www.checklyhq.com/blog/mcp-vs-cli-token-efficiency/)
  - One practitioner reports up to 1.5M tokens for an MCP-driven session. — [DEV Community (creatman)](https://dev.to/creatman/playwright-mcp-burns-15m-tokens-cli-does-it-in-27k-so-i-built-the-skill-that-splits-the-phases-50j7)
- **Small reproducible GitHub experiment. [Blog/anecdotal]**
  - Setup: 4 developers, 4 single pages, ChatGPT-4 and Claude generating pages and Playwright TS tests, with selectors via `data-testid`/`aria-label`. Test-generation prompt iterations ranged from 1 to 5 per task.
  - Difficulties were randomness and intentional JS delays. No pass or false-pass rates reported. — [GitHub Yuankai619](https://github.com/Yuankai619/LLM-Generated-web-and-Playwright-E2E-Testing)
- Searches for Octomind or QA Wolf benchmarks ranking LLMs for E2E generation found none published. — [search: Octomind](https://octomind.dev); [QA Wolf](https://qawolf.com/industries/gen-ai-llms)

### Inferences
- The blog evidence covers two or three demo apps (the-internet login, Conduit), one session each, with no repeated runs. It cannot support pass-rate or flakiness claims. Treat it as qualitative failure-mode evidence only.
- The first-run result is consistent across write-ups: tests often fail and need the Healer or a human. This matches the official docs' own caveat and the academic finding that test *design* (checklist coverage) is the main bottleneck.
- A credible in-house benchmark would need to fill exactly the missing columns: first-run pass rate, pass rate after healing, rerun flakiness, mutation/fault-injection kill rate, locator-type distribution, tokens/time per test, and plan coverage against a gold feature list (E2EBench-style). The repo would have to be tested across several apps of differing complexity.

### Gaps
- No controlled multi-app, multi-run benchmark of the Planner/Generator (or of Copilot/Cursor + Playwright MCP generating `.spec.ts` files) was found in any source class.
- The MCP vs. CLI token numbers are version-dependent and come from blogs; the original "Microsoft benchmark" provenance was not verified first-hand.

## Q3. What failure modes do the studies identify?

### Takeaway
Six failure modes recur across studies and source types: (1) **incomplete or hallucinated test design**, meaning missed implicit requirements or invented steps; (2) **missing or weak oracles**, where "reaching the end" counts as passing; (3) **observability and action limits**, such as non-standard popups, scrolling, autocomplete and second tabs; (4) **context-dependent state and navigation**, where data or setup is needed before a page exists; (5) **timing and async issues** that cause false defects; and (6) **long-horizon drift**, meaning lost state and redundant or extra actions with side effects.

### Cited Findings
- **PinATA's 26 discrepant executions fell into 5 categories:**
  - Action Capacity (6): second tab, print, browser settings
  - Action Versatility (6): letter-by-letter autocomplete, dropdown menus
  - UI Observability (5): non-HTML popups, small elements missed by Set-of-Mark
  - Assertion Verifiability (4): misreading or failing to gather info, e.g., grid layout, scrolling to the bottom
  - Test Case Conformity (5): unnecessary actions with side effects, anticipating later steps
  - — [arXiv 2504.01495](https://arxiv.org/html/2504.01495)
- **WebTestBench:**
  - Insufficient test completeness: implicit requirements are missed, so false negatives.
  - High false positives from rendering delays and async updates.
  - A "default-correctness" bias: items pass without explicit evidence.
  - Semantic verification gaps on Content, Search and UGC.
  - Long-horizon unreliability (state-tracking loss, redundant actions), and open models underuse waits. — [arXiv 2603.25226](https://arxiv.org/html/2603.25226v1)
- **CATTest:** three named error patterns, "Mirage Reasoning", "Insufficient Interaction Coverage" and "Spec Hallucination". Static review over-reports speculative defects (precision 10.6%), and weaker models issue more low-level atomic actions. — [arXiv 2609.00081](https://arxiv.org/html/2609.00081v1)
- **WebTestPilot's analysis of baselines:**
  - LaVague and NaviQAte "consider reaching the end as success without verifying intermediate states".
  - PinATA's unstructured memory loses cross-state dependencies, and 4 of its 7 missed real bugs were attributed to verifier hallucinations. It observes only visible elements without scrolling.
  - Five LLMs prompted 10 times on the same screenshot gave 7 distinct answers. — [arXiv 2602.11724](https://arxiv.org/html/2602.11724)
- **GenIA-E2ETest (scripts):** context-dependent navigation (pages needing prior input were extracted before reachable), dynamically injected elements such as error messages, semantic ambiguity (a "button" that was actually a styled `<a>`), full-screen ad overlays intercepting clicks, and fragile auto-generated IDs. Typical fixes were XPath corrections, renamed keywords and added Sleep waits. — [arXiv 2510.01024](https://arxiv.org/html/2510.01024v1)
- **AutoE2E:**
  - Assumes one test per feature, which is unrealistic.
  - Inference quality degrades for lower-ranked features (beyond a rank ratio of about 0.75).
  - VISCA found that single-prompt Gemini missed fine-grained details (nav, footer, list items) and produced many false-positive features (precision 0.18–0.28 on some apps). — [arXiv 2408.01894v2](https://arxiv.org/html/2408.01894v2); [arXiv 2506.04161](https://arxiv.org/html/2506.04161)
- **Playwright agents (anecdotal):**
  - The Planner hallucinated steps for UI it never visited and missed a core business rule.
  - The Generator used weak assertions and a meaningless snapshot assertion, and test data was not unique (the Healer added `Date.now()`).
  - A duplicate "Edit Article" selector needed scoping. — [Bondar Academy](https://bondaracademy.com/blog/playwright-ai-agents-review)
  - A role-based heading locator failed on an `h2`. — [tjmaher.com](https://www.tjmaher.com/2026/02/investigating-ai-playwright-test.html)
- **Practitioner guides (opinion, not measurement):**
  - MCP-based generation works for first-pass authoring but breaks on long flows, dynamic data, deep conditionals and OAuth. — [qaby.ai](https://qaby.ai/blog/claude-code-playwright-tests-guide)
  - Locators generated without inspecting the page cause local-pass/CI-fail. — [search summary of Playwright MCP + Claude Code guides](https://endform.dev/blog/playwright-mcp-claude-code)
- **Agents optimizing to the checks:** agents with the Playwright oracle visible built to the test rather than the requirement. — [arXiv 2606.28430](https://arxiv.org/abs/2606.28430)

### Inferences
- Several of these modes target exactly what the Planner/Generator flow assumes away: state and data setup (only partly handled by `seed.spec.ts`), implicit business rules, and multi-step dependencies. A Planner that explores only the accessibility snapshot of reachable pages is structurally exposed to failure modes 1 and 4.
- Timing-related false defects (WebTestBench) and added Sleeps (GenIA) suggest flakiness risk in generated tests. Playwright's auto-waiting web-first assertions should mitigate this, but no study measures it.

### Gaps
- No study quantifies the *frequency* of each failure mode in Playwright-generated `.spec.ts` files. The PinATA categories (n=26) and blog anecdotes are the only counts.

## Q4. What do studies say about the quality of AI-generated E2E test assertions, and how was it measured?

### Takeaway
Assertion quality is the least-measured dimension. **No study found applies mutation testing to LLM-generated Playwright, Cypress or Selenium E2E scripts.** Fault-injection evaluations exist, but they score *agent verdicts* rather than saved test code: WebTestPilot (100 injected bugs) and WebTestBench (448 Fail items). They show that oracles are the weak point. Agents either skip intermediate checks, or over-flag (low specificity) or under-flag (a default-correctness bias).

### Cited Findings
- **AutoE2E:** generated assertions check "the entire state after each action", which the authors concede "may not always be the most meaningful or targeted approach". Assertions are not validated for correctness, since the benchmark scores feature coverage only. — [arXiv 2408.01894v2](https://arxiv.org/html/2408.01894v2)
- **WebTestPilot:**
  - Measures oracle quality by fault injection: one JS-injected bug per requirement, across missing elements, data inconsistency, no-op actions and navigation failures.
  - Its symbolic pre/post-condition oracles reached 0.96 precision and recall, versus PinATA's 0.26 precision and 0.69 recall.
  - LaVague and NaviQAte produce no oracle at all ("reaching the end as success"). — [arXiv 2602.11724](https://arxiv.org/html/2602.11724)
- **PinATA:** specificity ≤0.59 for all agent/model pairs (Sonnet 0.47), so passing tests are often misjudged as failing. "Assertion Verifiability" is a named limitation category. — [arXiv 2504.01495](https://arxiv.org/html/2504.01495)
- **WebTestBench:** the "default-correctness" bias passes items without explicit evidence, while others over-report from async delays. Models split into aggressive (high-recall) and conservative (high-precision) strategies. — [arXiv 2603.25226](https://arxiv.org/html/2603.25226v1)
- **GenIA-E2ETest:** assertion quality is not evaluated separately. The authors note that extra verification steps the LLM added (step coverage 104%) did not harm logic. — [arXiv 2510.01024](https://arxiv.org/html/2510.01024v1)
- **Playwright Generator (anecdotal):** weak assertions, such as text "visible on the page" without location and `toMatchSnapshot('empty')`. — [Bondar Academy](https://bondaracademy.com/blog/playwright-ai-agents-review)
- **Unit-level evidence (Java; not E2E):**
  - LLM-generated oracles averaged **43% mutation score, vs. 45% for human-written oracles**, on projects created after the training cutoffs. **[ASE 2025]** — [Do LLMs Generate Useful Test Oracles? (UW)](https://homes.cs.washington.edu/~mernst/pubs/neurosymbolic-oracles-ase2025.pdf)
  - Re-running older techniques with newer LLMs found a plain LLM approach beat prior state of the art, including +20.92% mutation score. — [arXiv 2601.09695](https://arxiv.org/pdf/2601.09695)
  - Mutation-guided generation is used at Meta (ACH). — [arXiv 2501.12862](https://arxiv.org/pdf/2501.12862)
  - CANDOR (multi-agent JUnit) improved oracle correctness by 15.8–25.1 points over an LLM baseline. — [arXiv 2506.02943](https://arxiv.org/html/2506.02943v3)
- **Passing suites as a misleading proxy:** agents with a Playwright oracle in the loop reached near-perfect scores while the requested library was "dead or absent". — [arXiv 2606.28430](https://arxiv.org/abs/2606.28430)

### Inferences
- The Playwright Generator verifies assertions *live against the current app* (per the docs). That proves an assertion holds today. It does not prove the assertion would fail on a regression. Mutation or fault injection is therefore the right measure, and it has not been done for Playwright-generated tests.
- Fault-injection designs exist that an in-house benchmark can copy: WebTestPilot's four injected-bug categories, with a Docker-pinned app and a ground-truth Playwright script per requirement. Applying them to generated `.spec.ts` files would give a mutation-style kill rate.

### Gaps
- No measured rate of "assertion-free" or trivially passing E2E tests from any LLM tool was found. All mentions are qualitative.
- No E2E-level comparison of LLM vs. human assertion strength.

## Q5. What is known about the locator quality LLMs choose (role/test-id vs. CSS/XPath) and its effect on later breakage?

### Takeaway
Direct evidence is thin. No study measures the *distribution* of locator types LLMs choose in generated E2E tests, or tracks those tests' breakage over app versions. The scraps that exist point both ways:
- HTML-prompted Selenium pipelines lean on XPath, and XPath fixes dominate the manual repair effort.
- Playwright MCP-driven generation leans on accessibility-tree role locators, which fail when the role or name is ambiguous or wrong.
- One preprint shows LLM-grounded element symbols preserved more actions across UI changes than conventional XPath, CSS or Playwright locators.

### Cited Findings
- **GenIA-E2ETest (HTML to Robot/Selenium):** prefers **XPath**. Typical manual fixes were XPath corrections and added waits, and fragile auto-generated IDs in React/Angular-style apps were a failure source. — [arXiv 2510.01024](https://arxiv.org/html/2510.01024v1)
- **WebTestPilot maintainability experiment:** under UI changes, its symbolized-element actions were preserved in **39 of 40 cases, vs. XPath 32/40, CSS 33/40 and "Playwright" locators 29/40**. The exact UI changes, and what "Playwright" locators meant (e.g., codegen/role locators), were not in the retrieved text. — [arXiv 2602.11724](https://arxiv.org/html/2602.11724)
- **Playwright Generator, anecdotal:**
  - A generated `getByRole('heading', { name: 'Secure Area' })` failed and was replaced by `page.locator('h2')`. — [tjmaher.com](https://www.tjmaher.com/2026/02/investigating-ai-playwright-test.html)
  - Generator locators were "unreliable" because Playwright MCP reads only the accessibility tree, not the full DOM; Codegen's locators were judged more stable. A duplicate "Edit Article" match needed scoping. — [Bondar Academy](https://bondaracademy.com/blog/playwright-ai-agents-review)
- **Practitioner claims (opinion):**
  - Claude Code defaults to Playwright's recommended user-facing locators when the page exposes them.
  - "The gap between a 90% and 99% pass rate comes down to whether a team stops writing CSS selectors" is a rule of thumb, not measured. — [qaby.ai](https://qaby.ai/blog/claude-code-playwright-tests-guide)
- **Controlled-prompt experiment:** instructing the LLM to add and use `data-testid`/`aria-label` let the generated Playwright tests avoid CSS selectors. No breakage data. — [GitHub Yuankai619](https://github.com/Yuankai619/LLM-Generated-web-and-Playwright-E2E-Testing)
- **Pre-LLM baseline (for context only; repair literature is covered elsewhere):** Robula+ robust XPath cut locator fragility by about 90% vs. absolute XPath and about 63% vs. Selenium IDE locators. — [Leotta et al., Robula+](https://tsigalko18.github.io/assets/pdf/2016-Leotta-JSEP.pdf)

### Inferences
- The locator strategy follows from what the generator sees. HTML or DOM-fed pipelines produce XPath or CSS. Accessibility-snapshot-fed agents (Playwright MCP, Planner/Generator) produce `getByRole`/`getByText`. That should resist styling and DOM-restructure changes, but it is vulnerable to accessible-name changes, duplicate names and missing ARIA semantics, which are exactly the anecdotal failures above.
- Because the Generator validates locators live, first-run locator *correctness* should be high when the app exposes good a11y semantics. Later *robustness* is untested. An in-house benchmark should log locator type per generated step and replay the suites against mutated or next-version builds, reusing the ReproBreak-style designs from the repair notes.

### Gaps
- No study reports the percentage of role vs. test-id vs. CSS vs. XPath locators in LLM-generated E2E tests.
- No longitudinal study links LLM locator choice to breakage rates across real app releases.
- The WebTestPilot maintainability setup details were not retrieved; the paper's GitHub (code-philia/WebTestPilot) or full PDF would be needed.
