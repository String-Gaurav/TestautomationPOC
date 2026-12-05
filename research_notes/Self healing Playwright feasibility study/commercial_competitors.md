# Commercial landscape: AI/self-healing UI test automation and locator-maintenance vendors (as of 21 Oct 2026), with a Playwright/TypeScript focus

All web pages were accessed on 2026-10-21 unless a different date is given. "Vendor-reported" means the number comes from the vendor's own marketing or docs and has not been independently verified. Prices are dated to the access date (2026-10-21) unless stated otherwise.

---

## Q1. Verification of the three blueprint claims (Katalon, BrowserStack, Momentic)

### Takeaway
All three claims are **substantially confirmed**, each with nuances. (1) Katalon: confirmed. Its AI healing is new (beta in v11.0, Jan 2026), needs an OpenAI key, and only heals Katalon Studio test objects, not Playwright code. (2) BrowserStack: confirmed, including MCP and GitHub-PR propagation. Playwright support exists but the docs call it "limited capacity": Chromium only, Automate Pro plan only, and a prior successful run is required. The docs do not explicitly list Playwright languages. (3) Momentic: every technical claim and number is confirmed. The post shows no visible date; it appears to be from about June 2026.

### Cited Findings

**Claim 1: Katalon (status: CONFIRMED, with caveats)**
- The URL in the blueprint (`https://docs.katalon.com/docs/maintain/self-healing-tests-in-katalon-studio/`) returned an empty page to the fetcher. The same content is at the canonical docs path `docs.katalon.com/katalon-studio/maintain-tests/self-healing-tests-in-katalon-studio`. — [Katalon docs](https://docs.katalon.com/katalon-studio/maintain-tests/self-healing-tests-in-katalon-studio)
- **Classic healing in configurable order: confirmed.** When the original locator fails, Studio tries the object's other known locators. WebUI default methods are XPath, Attributes, CSS, Image and Smart Locator. Docs: "Katalon Studio tries to generate the object locator with the method at the top first", and XPath sub-types can be reordered by drag. If a locator works, the run continues and ends with a replacement suggestion. — [Katalon docs](https://docs.katalon.com/katalon-studio/maintain-tests/self-healing-tests-in-katalon-studio)
- **LLM fallback: confirmed.** If classic healing fails, AI healing "uses a Large Language Model (LLM) to analyze signals such as page source, accessibility tree" plus full-page and element screenshots. Users choose which inputs to send. The docs say more inputs improve accuracy but raise time and cost, and screenshots cost the most. — [Katalon docs](https://docs.katalon.com/katalon-studio/maintain-tests/self-healing-tests-in-katalon-studio)
- **Approve/discard: confirmed.** The "Self-healing Insights" tab lists Broken Locator, Proposed Locator, Recovered By and a screenshot preview. **Approve** saves the proposed locator as the new default; **Discard** rejects it. From v11.6.0, an approved fix is reused "only for the same Test Object and locator method", and for XPath, CSS, Image and Smart Locator the locator value must also match. — [Katalon docs](https://docs.katalon.com/katalon-studio/maintain-tests/self-healing-tests-in-katalon-studio)
- **Requirements:** an active Katalon Studio license, and Execution Viewer enabled. The LLM is configured via Preferences > AI Configurations or an `OPENAI_API_KEY`/`SELF_HEALING_AI_MODEL` system property, falling back to "gpt-4o-mini" if unset. Passing the key as a launch argument may expose it. — [Katalon docs](https://docs.katalon.com/katalon-studio/maintain-tests/self-healing-tests-in-katalon-studio). A search-engine summary of the same docs says AI self-healing "currently supports OpenAI models only" and needs a personal API key. I did not read that line on the page myself. — [Katalon docs via search](https://docs.katalon.com/katalon-studio/maintain-tests/self-healing-tests-in-katalon-studio)
- **Documented limitations:** AI healing "might have issues finding the element with the image locator". Healing Wait/Verify keywords "may lead to false positives and test flakiness". Auto-excluded keywords cannot be changed. — [Katalon docs](https://docs.katalon.com/katalon-studio/maintain-tests/self-healing-tests-in-katalon-studio)
- **Timeline:** Studio 11.0.0 (26 Jan 2026) lists "AI Mobile Self-healing". A January 2026 product roundup calls AI self-healing for web and mobile a beta. 11.2.0 (27 May 2026) prioritises element screenshots when choosing locators. Classic mobile self-healing arrived in 10.3. — [Katalon 11.x release notes](https://docs.katalon.com/katalon-studio/release-notes/katalon-studio-release-notes-version-11.x); [Katalon roundup Jan 2026](https://katalon.com/resources-center/blog/katalon-product-roundup-january-2026); [Katalon forum 11.2.0 release note](https://forum.katalon.com/t/release-note-katalon-studio-11-2-0-may-27-2026/191249)
- **Scope caveat (important for the blueprint):** healing applies to Katalon Studio Test Objects (Groovy/Java keywords). A Katalon webinar recorded 14 Oct 2026 pitches running *existing* Playwright TypeScript suites "as it is" on managed cloud runners with consolidated reporting and flakiness analytics. It does **not** mention self-healing for Playwright. — [Katalon webinar](https://katalon.com/webinars/bring-playwright-into-katalon). A September 2025 forum reply said Playwright support was not on that year's roadmap. — [Katalon forum via search](https://forum.katalon.com/t/coming-soon-ask-katalon-anything-aka-sept-2025-ai-meets-web-testing/181701)

**Claim 2: BrowserStack Automate Self-Heal (status: CONFIRMED for Selenium; PARTIALLY CONFIRMED for Playwright)**
- **Historical context + AI signals: confirmed.** "Each time your test interacts with an element, Self-Heal Agent securely stores key information about that element": the locator, nearby attributes and DOM structure. When a locator fails, it evaluates the last successful context, generates an alternate locator and continues. The docs mention "AI signals" without explaining them. — [BrowserStack Selenium self-heal docs](https://www.browserstack.com/docs/automate/selenium/self-healing)
- **Runtime recovery: confirmed** (same-run substitution). Prerequisite: "Self-Heal requires at least one successful test execution with the same `elementIdentifier`", and identifiers must match exactly. `.text='Log in'` and `.text='log in'` count as different identifiers. — [BrowserStack Selenium docs](https://www.browserstack.com/docs/automate/selenium/self-healing); [BrowserStack Automate Self-Hosted Playwright docs](https://www.browserstack.com/docs/automate-self-hosted/playwright/self-healing)
- **Build-level reports: confirmed.** Healed locators appear in per-build reports and in the session Text Logs, filterable to show only healed locators. A REST API returns build-level self-heal reports for Selenium. For Playwright, Build Insights has a "Self-Healed Test" CTA and a Self-Healing Insights widget. — [Selenium docs](https://www.browserstack.com/docs/automate/selenium/self-healing); [Playwright docs](https://www.browserstack.com/docs/automate/playwright/self-healing). An older Playwright docs page described the build-level report as "coming soon", so this is recent. — [search summary of BrowserStack Playwright docs](https://www.browserstack.com/docs/automate/playwright/self-healing-old)
- **Propagation into code/review: confirmed.** Two routes: (a) healed locators from a build can be applied to test files through the BrowserStack MCP server; (b) BrowserStack SDK users can raise a GitHub pull request from the Self-Healing report. No other approval workflow is described. — [Selenium docs](https://www.browserstack.com/docs/automate/selenium/self-healing); [Playwright docs](https://www.browserstack.com/docs/automate/playwright/self-healing)
- **Playwright support: yes, but restricted.** The docs say "Self-Heal for Playwright is presently in limited capacity" and lacks some Selenium features. Supported browsers are Chrome v126+, Edge v126+ and Playwright-bundled Chromium; incognito Chrome is not supported. Requires "Automate Pro plan" plus BrowserStack AI enabled on the account. Enabled with `selfHeal: true` in `browserstack.yml` or `bstack:options`. — [BrowserStack Playwright self-heal docs](https://www.browserstack.com/docs/automate/playwright/self-healing)
- **Languages: UNVERIFIABLE for Playwright specifically.** The Playwright page does not list supported languages. Its capability snippets use generic tabs (Java, Node.js, C#, PHP, Python, Ruby), and Playwright has no official PHP or Ruby bindings. For Selenium, examples cover Java, Node.js, C#, PHP, Python and Ruby, plus SDK configs for WebdriverIO and Nightwatch. — [Playwright docs](https://www.browserstack.com/docs/automate/playwright/self-healing); [Selenium docs](https://www.browserstack.com/docs/automate/selenium/self-healing)
- **Other limits:** `findElements` healing is Beta and on request (Selenium). Healing adds execution overhead. Failures from system issues, WebDriver problems, or elements that really are gone cannot be healed. — [Selenium docs](https://www.browserstack.com/docs/automate/selenium/self-healing)
- **Self-hosted variant:** a Playwright self-heal page also exists for "Automate Self-Hosted" and is marked beta. "Once an element is successfully located on the page, its DOM path is logged for future reference." The page recommends that you "replace the locators in your test script with self-healed locators" and warns that healing can hide real defects. It does not say where heal data is stored. — [BrowserStack Automate Self-Hosted docs](https://www.browserstack.com/docs/automate-self-hosted/playwright/self-healing). The related TurboScale self-hosted product runs grids in the customer's own AWS, Azure or GCP account. — [BrowserStack TurboScale docs](https://browserstack.com/docs/automate-turboscale/overview/what-is-automate-turboscale). Its terms disclaim warranty, SLA and data archiving, and say it is provided for "Trial purposes", which may be outdated. — [TurboScale T&C](https://www.browserstack.com/docs/automate-turboscale/references/terms-and-conditions)
- **Data/privacy:** the docs say only that element info is stored "securely". They give no retention period, location or training-use statement. — [Selenium docs](https://www.browserstack.com/docs/automate/selenium/self-healing)

**Claim 3: Momentic blog "Teaching Browser Agents User Intent" (status: CONFIRMED; date approximate)**
- **Title, author, date:** the displayed title is "Most Browser Agents 'See' the DOM. Ours Had to Understand User Intent.", by Henry Haefliger (Founding Engineer), Part 1 of a series. The page shows **no visible publication date**. Page metadata shows last-updated 2026-06-23T23:56:43Z. — [Momentic blog post](https://momentic.ai/blog/teaching-browser-agents-user-intent); [Momentic blog index](https://momentic.ai/blog). A search-engine snippet dates it 1 June 2026. — [search result for the post](https://momentic.ai/blog/teaching-browser-agents-user-intent). **Best estimate: published June 2026.**
- **AI finds the element by intent; multiple unique CSS selectors plus a DOM snapshot are cached: confirmed.** Quotes: "Momentic generates a list of unique, matching CSS selectors for that element." "We also snapshot the DOM node." — [Momentic blog](https://momentic.ai/blog/teaching-browser-agents-user-intent)
- **Grouping and validation: confirmed.** On later runs, every stored selector is evaluated against the page. Results are grouped by matched element, and the element matched by the most selectors is compared with the previous snapshot. — [Momentic blog](https://momentic.ai/blog/teaching-browser-agents-user-intent)
- **Intent-specific attributes reject false matches: confirmed.** The locator agent was changed to classify the "attributes" (properties that "must remain the same") and the "related elements" it used. Example: "the blue button" must stay blue, otherwise the cache hit is rejected. — [Momentic blog](https://momentic.ai/blog/teaching-browser-agents-user-intent)
- **AI called on a cache miss: confirmed.** "every time the cache busted, we had to pay for an AI completion." — [Momentic blog](https://momentic.ai/blog/teaching-browser-agents-user-intent)
- **Numbers: confirmed exactly.** "We've now maintained a cache hit rate over 95% while limiting false positives." Cached steps "execute steps in 300ms on average, while a completely uncached step takes over 5s due to LLM latency." Both are **vendor-reported**. — [Momentic blog](https://momentic.ai/blog/teaching-browser-agents-user-intent)
- **Branch/version isolation: confirmed.** One shared cache caused "cache pollution across branches". The fix stores a cache per branch/version combination. Branches inherit from their merge base on main, and CLIs "could only use caches generated by versions less than or equal to their own version." — [Momentic blog](https://momentic.ai/blog/teaching-browser-agents-user-intent)
- **False misses and false hits: confirmed.** False misses: randomized classnames, IDs and hrefs meant "it was very common to bust the cache over inconsequential changes". False hits: short, attribute-light list/table elements, where "it was common for our validation to miss the features that mattered to the user's intent", so nth-child selectors picked the wrong row after reordering. — [Momentic blog](https://momentic.ai/blog/teaching-browser-agents-user-intent)
- **Scale context:** a companion post, "How We Ditched Postgres for ClickHouse to Process 12 Billion Caches Per Day", covers the cache backend. — [Momentic blog index](https://momentic.ai/blog)

### Inferences
- All three claims are accurate enough to cite. Update the Katalon URL to the canonical docs path. Add that Katalon AI healing is a 2026 feature (beta in 11.0) and BYO-OpenAI-key.
- BrowserStack's Playwright healing is grid-coupled (it only works when tests run on BrowserStack), Chromium-only and sold on the top tier. That is a narrower competitor for Playwright/TS teams than the Selenium docs suggest.
- Momentic's post is the clearest public description of an "intent cache + AI on miss" design. It is functionally close to the blueprint's "versioned locator registry + AI-last fallback", but it lives inside Momentic's YAML/cloud product, not in user-owned Playwright code.

### Gaps
- No exact publication date is shown on the Momentic post page. The June 2026 date comes from a search snippet plus page metadata.
- BrowserStack does not publish Playwright language support for self-heal, nor retention or training-use terms for stored element data.
- I did not see the Katalon "OpenAI models only" sentence directly; it comes from a search summary of the docs page.

---

## Q2. Vendor dossier: healing mechanism, compatibility with existing Playwright/TS suites, deployment, privacy, review workflow

### Takeaway
The market splits into four groups:
- **(A) Cloud grids that heal existing scripts at runtime:** BrowserStack, TestMu AI (formerly LambdaTest), and Applitools Execution Cloud (Selenium/WDIO only). These only work on the vendor's grid.
- **(B) Proprietary low-code/no-code platforms** whose healing applies only to tests authored in their own recorder or DSL: Katalon, Testim, mabl, Functionize, Testsigma, ACCELQ, Reflect, Rainforest, Virtuoso, Autify, Sauce AI Authoring.
- **(C) AI-native vendors that generate Playwright code and maintain it by patch/PR, or in their own runtime:** Momentic (YAML), QA Wolf, Checksum, Stably, Leapwork Play. Octomind was in this group but shut down in May 2026.
- **(D) Free/open-source Playwright Test Agents** (planner/generator/healer, v1.56, Oct 2025). These patch code agentically.

I found **no commercial vendor that sells a self-hosted, source-licensed library** that adds same-run healing and a versioned locator registry to an existing Playwright/TypeScript suite.

### Cited Findings

**A. Grid/cloud runtime healers of existing scripts**

- **BrowserStack (Automate Self-Heal / Self-Healing Agent).** See Q1 for mechanics. The Self-Healing Agent was announced 17 Nov 2025 with "two-phase" healing: a runtime fix so the pipeline keeps moving, then a proposed permanent code update. It ships with healing logs and supports Selenium, Playwright and Appium on Automate, App Automate and Low-Code Automation. **Vendor-reported:** teams spend about "15 minutes" per broken locator, and the agent reduced automation build failures by 40%. — [The Week / PTI reprint of press release, 18 Nov 2025](https://www.theweek.in/wire-updates/business/2025/11/18/dcm13-browserstack.html). It follows BrowserStack's 30 Jun 2025 AI agent suite. — [BrowserStack press](https://www.browserstack.com/press/browserstack-launches-suite-of-ai-agents-to-redefine-software-quality-at-scale)
- **TestMu AI (rebranded from LambdaTest on 12 Jan 2026).** — [Channel Insider](https://www.channelinsider.com/ai/lambdatest-rebrands-to-testmu-ai/)
  - **Auto Healing for Playwright:** supports JavaScript/Node.js, Python, C# and Java. Enable with `autoHeal: true` in `LT:Options` when connecting to `wss://cdp.lambdatest.com/playwright`. Mechanism: when a locator finds an element, its DOM path is recorded; if the element later goes missing, new locators are generated from those records ("adjusts broken locators by merging attributes and context"). The docs say "There are no Prerequisites required", and that the feature "may also mask real issues" and "works best with simple locator changes". — [TestMu Playwright auto-healing docs](https://www.lambdatest.com/support/docs/playwright-auto-healing/)
  - **Selenium Auto Healing:** Java, Node.js, C#, PHP, Python and Ruby. Requires `smartWait` disabled. Supports `lambda-heal-start`/`lambda-heal-stop` hooks. The dashboard shows healed vs original selector. — [TestMu Selenium auto-healing docs](https://www.lambdatest.com/support/docs/auto-healing/)
  - **Smart Heal (Appium):** announced Sept 2025 in closed beta. — [BusinessWire](https://www.businesswire.com/news/home/20250910940011/en)
  - **KaneAI:** natural-language authoring with auto-heal, exportable to Playwright, Selenium, Cypress and Appium (marketing claim). — [TestMu Playwright-alternative page](https://www.testmuai.com/playwright-alternative/)
  - **Review workflow:** none documented beyond the log view.
- **Applitools Execution Cloud.** An "AI-based self-healing mechanism which allows your tests to run successfully, even if an element locator has changed." The docs say it "supports Selenium and WDIO tests, and uses Chrome", with prerequisites listed for Selenium Java/JS/Python/C#/Ruby, WebdriverIO and Robot Framework. **Playwright is not listed.** It runs on a US-hosted cloud by default, with an optional Australia region. Access is granted via Applitools Support. — [Applitools Execution Cloud page/docs](https://applitools.com/platform/execution-cloud/)
- **Applitools Autonomous:** a separate platform. A third-party roundup says healed locator and visual-checkpoint changes are "grouped, then approved with one click". — [Rework, updated 17 Aug 2026](https://resources.rework.com/tools/ai-agents/best-ai-agents-for-qa-testing-2026)
- **Sauce Labs.** No documented runtime self-healing for customers' existing Selenium/Playwright scripts was found.
  - Sauce AI for Test Authoring (natural language to editable steps with XPath selectors) is a paid add-on for Enterprise. — [Sauce docs](https://docs.saucelabs.com/sauce-ai/ai-authoring/)
  - The product page labels AI-driven self-healing "(coming soon)", while a Sauce blog describes it as working. Status is inconsistent. — [Sauce product page](https://saucelabs.com/products/sauce-ai-for-authoring); [Sauce blog](https://saucelabs.com/resources/blog/sauce-ai-for-test-authoring-is-here)
  - A 2026 roadmap webinar (3 Feb 2026) lists self-healing as a topic. — [Sauce webinar](https://saucelabs.com/resources/webinar/hot-sauce-releases-2026-product-roadmap)
  - Sauce AI for Insights launched Nov 2025. — [DevOps Digest](https://www.devopsdigest.com/node/13963)

**B. Proprietary-platform healers (heal only tests authored in the vendor's tool)**

- **Katalon:** see Q1. Deployment: Enterprise includes "Private cloud or on-premises deployment", hybrid licensing and offline/air-gapped activation. — [Katalon pricing](https://katalon.com/pricing). Privacy: AI healing sends page source, accessibility tree and screenshots to the configured LLM (OpenAI key). — [Katalon docs](https://docs.katalon.com/katalon-studio/maintain-tests/self-healing-tests-in-katalon-studio)
- **Tricentis Testim (Smart Locators).**
  - At record time, Testim weights many attributes (docs say "potentially hundreds") and assigns confidence. At playback it tries the highest-confidence locator, then falls back to others ("If some attributes change, the Smart Locator will use other attributes"). If a locator score drops below 70%, Testim automatically tries to improve it ("auto-improve"). Manually editing a Smart Locator disables auto-improve. — [Tricentis Testim docs (via search)](https://docs.tricentis.com/testim/content/editing-tests/editing-your-tests/editing-target-element-properties.htm); [Testim auto-improve announcement](https://testim.io/?p=6611)
  - Healing happens at runtime inside Testim's own platform. Critics call the weighting a "black box". — [Momentic review of Testim (competitor)](https://www.momentic.ai/resources/testim-review-2025-is-smart-locators-enough)
  - I found no evidence that Testim heals existing Playwright code (no 2026 Playwright announcement). — [search of Tricentis 2026 news](https://www.businesswire.com/news/home/20250624859994/en/Tricentis-Leads-New-Era-of-Agentic-AI-to-Scale-Enterprise-Grade-Autonomous-Software-Quality)
- **mabl.**
  - **Standard auto-heal** uses an element model of multiple attributes. **Advanced auto-heal** (GenAI) runs "in cloud runs, if standard auto-healing strategies do not find a good match", using generative AI "to identify semantic similarities with new text and meaningful attribute values". It does not run until a test has passed in a plan "at least 5 times". A low-confidence best match makes the step fail rather than heal. The element model updates only for passing plan runs; ad-hoc or failed runs only log the heal. Advanced auto-heal is GA for all workspaces. — [mabl help: how auto-heal works (via search)](https://help.mabl.com/docs/how-auto-heal-works); [mabl help article (via search)](https://help.mabl.com/hc/en-us/articles/23957792525588)
  - Marketing says the agent "autonomously updates element locators and test steps". There is no mandatory approval gate. — [mabl auto-healing page](https://www.mabl.com/auto-healing)
  - **Playwright:** an *experimental* CLI import converts Playwright tests into mabl tests. "Variables, code blocks, if statements, and loops are not migrated". Choosing "Run test to activate auto-heal" converts selectors into mabl steps with auto-heal. — [mabl docs: migrating Playwright tests](https://docs.mabl.com/docs/mabl-cli/migrating-playwright-tests.md). Export to Playwright is available from CLI 1.50, but many step types are unsupported. — [mabl changelog](https://api.help.mabl.com/changelog/export-mabl-tests-to-playwright)
  - So mabl heals only mabl tests, not your Playwright repo.
- **Functionize.**
  - AI-native cloud platform. Platform 6.0 (Oct 2024) added agents that generate, run and self-heal tests. — [Pulse 2.0 interview, Jan 2026](https://pulse2.com/functionize-profile-tamas-cser-interview/)
  - The pricing page now brands the product "Functionize Studio". It "builds it, runs it, and keeps it green". It does not say whether tests can be exported to Playwright or describe any deployment model. — [Functionize pricing](https://www.functionize.com/pricing)
- **Testsigma.**
  - Pro includes "Auto-healing scripts". Enterprise offers "Public, Private, or On-Prem Cloud Deployment". Playwright is not mentioned. — [Testsigma pricing](https://testsigma.com/pricing)
  - An Apache-2.0 Community Edition is self-hostable via Docker. One third-party source says the Healer Agent is *not* in the Community Edition. — [Bug0 (competitor) on Testsigma OSS](https://bug0.com/knowledge-base/testsigma-open-source)
- **ACCELQ.**
  - Codeless platform. Pricing lists "Autonomous Self healing" and "Self-healing for Element ID". Offered as Cloud or On-Premise (on-prem requires a minimum of 10 licenses; private cloud is priced like on-prem). — [ACCELQ pricing](https://www.accelq.com/pricing/)
  - ACCELQ positions itself *against* Playwright; I found no Playwright engine. **Vendor-reported:** "72% lower test maintenance overhead". — [ACCELQ Autopilot vs Playwright page](https://www.accelq.com/staging-accelq-vs-playwright/)
- **SmartBear Reflect** (acquired by SmartBear on 25 Jan 2024).
  - No-code cloud recorder; tests do not export to Playwright code. — [DevOps.com](https://devops.com/smartbear-acquires-reflect-to-gain-generative-ai-based-testing-tool/); [Stork review (via search)](https://www.stork.ai/en/reflect-2)
  - The SmartBear AI layer "adapts tests when the UI changes". — [SmartBear blog](https://smartbear.com/blog/reflect-vs-playwright-choosing-the-right-test-automation-approach)
  - A competitor claims it has "limited self-healing". — [BugBug (competitor)](https://bugbug.io/blog/test-automation-tools/top-reflect-run-alternatives.md)
  - On 31 Mar 2026, Reflect gained an agentic capability to generate tests from the IDE. — [SmartBear news release](https://smartbear.com/news/news-releases/ai-enhancements-across-entire-testing-lifecycle)
  - SmartBear also launched **BearQ** (an agentic QA system) in March 2026. — [BusinessWire, 18 Mar 2026](https://www.businesswire.com/news/home/20260318380812/en/SmartBear-Introduces-BearQAutonomous-Testing-for-Software-Applications-Sets-New-Standard-for-Application-Integrity)
- **Rainforest QA.**
  - Plain-English no-code tests, an AI Test Planner, and self-healing that "updates tests when the UI changes". The page gives no technical detail and no Playwright code. Pricing is "Talk to Sales". **Vendor-reported:** "17,000 teams". — [Rainforest pricing page](https://www.rainforestqa.com/pricing)
  - An aggregator notes an Aug 2025 brand refresh and a pivot from crowdsourced QA to AI automation (weak source). — [yespress](https://yespress.io/rainforest-qa.md)
- **Autify.**
  - Aximo (AI agent product) is priced by credits per step, using Sonnet 5.5, Haiku 4.5 or Kimi K2.6. On-prem/dedicated infrastructure is Enterprise-only. "Script Generation" (Team+) lets a coding agent use Aximo context through MCP to write Playwright, Selenium or Cypress scripts that "is yours to keep". — [Autify pricing](https://autify.com/pricing)
  - **Autify Nexus** is "built on Playwright" with AI-driven self-healing (third-party descriptions). Its own page returned 404. — [Stork (via search)](https://www.stork.ai/en/autify)
- **Virtuoso QA.**
  - NLP no-code platform. "Below the confidence line it fails instead of guessing… Every healing decision is logged". Heals are accepted "with a click". — [Virtuoso autonomous QA page (via search)](https://www.virtuosoqa.com/solutions/autonomous-qa)
  - **Vendor-reported:** "self-healed steps are accepted by our users 95% of the time". This is a user-acceptance rate, not ground-truth accuracy. — [Virtuoso FAQ (via search)](https://docs.virtuoso.qa/guide/getting-started/FAQs.html); [Virtuoso post (via search)](https://www.virtuosoqa.com/post/test-healing-facts)
  - The pricing page mentions migration off Selenium/Tosca "without a rewrite" but no Playwright export. — [Virtuoso pricing](https://www.virtuosoqa.com/pricing)

**C. AI-native vendors maintaining Playwright-style code or intent tests**

- **Momentic.**
  - Tests are Momentic YAML/natural-language steps, not hand-written Playwright. Momentic's docs state that in plain Playwright a broken locator is a test failure, while Momentic heals on miss. — [Momentic docs: Playwright comparison (via search)](https://momentic.ai/docs/comparisons/playwright)
  - **Healing layers:** (1) in-run locator auto-heal ("The resolution applies to the current run and never edits the test"); (2) in-run failure recovery (CI-only, maximum 3 per run); (3) permanent healing via `momentic ai triage`. Triage agents re-execute candidate fixes in a live browser, then deliver a PR (default), draft PR, direct commit or patch. A circuit breaker skips triage when at least 20 failures and at least 50% of the run failed. Heal PRs can request the original commit authors as reviewers (off by default). — [Momentic auto-heal docs](https://momentic.ai/docs/reliability/auto-heal.md)
  - Runs on Momentic-hosted browsers/emulators; local browsers are possible via the CLI. SOC 2 Type 2 on all plans. — [Momentic pricing](https://momentic.ai/pricing)
  - Funding: $3.7M seed (Mar 2025) and $15M Series A led by Standard Capital (24 Nov 2025), $19.2M total. Customers include Notion, Quora, Webflow and Xero. **Vendor-reported:** more than 200M test steps automated in a month. — [TechCrunch](https://techcrunch.com/2025/11/24/momentic-raises-15m-to-automate-software-testing); [SiliconANGLE](https://siliconangle.com/2025/03/04/momentic-raises-3-7m-redefine-software-testing-ai/)
- **QA Wolf.**
  - Tests are "open-source Playwright and Appium code you can export anytime". Maintenance is AI-driven ("Broken tests are fixed automatically as your app changes"). An optional Coverage-as-a-Service tier adds humans who investigate failures within 24 hours. — [QA Wolf pricing](https://www.qawolf.com/pricing)
  - QA Wolf says a maintenance agent diagnoses the failure and updates the test after confirming root cause, using "150+ specialized AI agents". This is patching code, not same-run substitution. — [QA Wolf education page (via search)](https://www.qawolf.com/education/playwright-automation-tool)
  - QA Wolf runs the tests on its own platform.
- **Checksum.ai.**
  - Generates "Playwright for end-to-end tests that lives in your repository". "When a selector changes or a flow shifts, Checksum detects the failure, fixes the test, and opens a PR for your review." **Vendor-reported:** "About 70% of failures resolve this way without any human involvement". — [Checksum homepage](https://checksum.ai)
  - Positioned as "Your coding agent needs a testing buddy". Also sells a "Results as a Service" tier with human verification. — [Checksum homepage](https://checksum.ai)
  - Funding: a single unverified $750K seed (2023). — [yespress profile](https://yespress.io/gal-vered.md)
- **Stably AI** (closest to the blueprint's runtime layer). A "Playwright-compatible SDK": you keep `playwright.config.*`, fixtures and `expect`, import from `@stablyai/playwright-test`, and run `npx stably test` to enable auto-heal. — [Stably SDK docs](https://docs.stably.ai/stably-sdk/overview.md). A now-404 docs page said auto-heal "requires locators that use describe()". — [Stably auto-heal docs (search snippet)](https://docs.stably.ai/stably-sdk/ai-auto-heal). It is SaaS-metered, and I found no self-hosted option.
- **Leapwork Play.** Cloud Chromium execution; agents "compile into deterministic TypeScript". "When the app changes, self-healing AI fixes the broken step instead of failing the run", with Git version control and "human-in-the-loop approval". — [Leapwork Play page](https://leapwork.com/leapwork-play/). A blog post (24 Aug 2026) says healing "stops to flag uncertainty rather than proceeding with a guess" and "Repairs become explicit, traceable decisions". — [Leapwork blog](https://leapwork.com/?p=12870)
- **Octomind (DEFUNCT).** It analysed Playwright traces and DOM snapshots to suggest auto-fix patches, and tests were standard Playwright code. It shut down in May 2026; see Q4. — [rywalker research note](https://rywalker.com/research/octomind)

**D. Free/open-source substitute**

- **Playwright Test Agents.** Introduced in Playwright v1.56.0 (GitHub release dated 06 Oct; newreleases.io shows "12 months ago" as of Oct 2026, so Oct 2025). They comprise planner, generator and healer. The healer "Replays the failing steps", "Inspects the current UI for equivalent elements", "Suggests a patch" (locator, wait or data fix), and "Re-runs the test until it passes or until guardrails stop the loop". It may mark a test skipped "if the healer believes that functionality is broken". Set up via `npx playwright init-agents --loop=<vscode|claude|codex|opencode>`. — [Playwright docs: Test Agents](https://playwright.dev/docs/test-agents); [GitHub release v1.56.0](https://github.com/microsoft/playwright/releases/tag/v1.56.0); [newreleases.io](https://newreleases.io/project/npm/playwright/release/1.56.0)
- Leapwork, a competitor, criticises this healer as "a change to your test that nobody approved, nobody reviewed". — [Leapwork blog via search](https://leapwork.com/?p=12870)

### Inferences
- **Same-run runtime healing of existing Playwright/TS code** is available commercially only from (a) grid vendors (BrowserStack, TestMu), which require running on their cloud, and (b) Stably, which requires their CLI/SDK and metered SaaS. None is self-hosted with source access. BrowserStack's self-hosted grid is the nearest exception, but it is beta, its trial-oriented terms apply, and it is still a BrowserStack product.
- **Patch/PR-based healing** is crowded and increasingly commoditised. Checksum, QA Wolf, Momentic triage, BrowserStack's PR/MCP route and Playwright's free healer agent all compete here.
- **A versioned, branch-aware locator cache/registry** exists in Momentic, but only inside its platform, plus proprietary element models (mabl, Testim, Katalon's approved fixes). No vendor offers it as an in-repo, user-owned artifact for Playwright TS.
- **No vendor documents a "preflight DOM reconciliation" pass** that runs before tests start. Every healer surveyed is reactive at runtime or after the run. Several need prior successful runs as a baseline (BrowserStack: at least 1; mabl: at least 5 plan passes).
- **Approval workflows** are weakest among runtime healers: TestMu has a log only, and mabl and Functionize have no documented mandatory gate. They are strongest in Katalon (approve/discard), Virtuoso and Applitools Autonomous (one-click approve), and PR-based tools.

### Gaps
- No primary docs reachable for Autify Nexus self-healing mechanics (page 404) or Rainforest healing internals.
- Testim's current Playwright stance is unconfirmed. Tricentis docs were only seen via search snippets because the blog fetch failed.
- mabl help-center pages returned 403. mabl details come from search snippets of those pages plus the docs.mabl.com mirror.
- Stably's auto-heal mechanics page now 404s, so the describe() requirement is from a search snippet only.

---

## Q3. Published pricing (dated) and vendor-reported metrics

### Takeaway
Every vendor sells subscriptions or usage meters (per parallel, per seat, per credit, per run, or per maintained workflow). **No vendor offers a one-time or perpetual source-code license.** Published prices for Playwright-relevant healing range from about $1 per web test run (QA Wolf) and $125/month (Momentic) up to $225/month per parallel (BrowserStack Pro, annual). Enterprise tiers are quote-only, with third-party estimates of $10K–$100K+ per year.

### Cited Findings (prices as displayed on 2026-10-21 unless noted)
- **BrowserStack Automate (annual billing, 1 parallel):** Chrome Desktop $59/mo; Desktop $99/mo; Desktop & Mobile $175/mo; **Desktop & Mobile Pro $225/mo**, the only tier with the Self-healing, Test Failure Analysis and Test Selection agents. No monthly-billing prices shown. — [BrowserStack pricing](https://www.browserstack.com/pricing?product=automate)
- **TestMu AI (annual billing):**
  - Free: 100 lifetime automation minutes.
  - Web Automation Linux $29/mo; Web Automation Desktop $79/mo (adds Playwright); Virtual Cloud $139/mo; Real Device Plus $199/mo (includes "Smart AI Heal").
  - HyperExecute $159/mo.
  - KaneAI Starter $17, Pro $89, Max $179 (monthly billing $19/$99/$199). KaneAI auto-heal costs 1.5–2.5 credits per step.
  - The pricing page does not tie Playwright Auto Healing to a specific tier.
  - [TestMu pricing](https://www.testmuai.com/pricing/)
- **Katalon:** Free $0; **Professional $1,000/seat/year** (shown as about $84/seat/month; list $2,199, "Save 55%" on the first 3 seats until Oct 31, 2026); Enterprise custom. "AI self-healing" is in Professional and Enterprise only. — [Katalon pricing](https://katalon.com/pricing). A third-party roundup lists Katalon "True Platform" at $70/seat/month. — [Rework, 17 Aug 2026](https://resources.rework.com/tools/ai-agents/best-ai-agents-for-qa-testing-2026)
- **Momentic:**
  - Free $0 (2,000 credits/mo, 5 concurrent browsers).
  - **Pay-as-you-go $125/mo** (10,000 credits, then $0.01875/credit).
  - Enterprise custom (test-based).
  - A normal step costs 1 credit; an AI or recovery step costs 2. Triage costs 500 credits/run; failure classification 100 credits/run.
  - [Momentic pricing](https://momentic.ai/pricing)
- **QA Wolf:**
  - **$1 per web run**, $2 per mobile or desktop run. Each run includes 5 minutes; up to 3 attempts per run, billed on the longest. No seats, and AI is "unlimited".
  - Example given on the page: 50 tests daily is about $13,000 per year.
  - Managed services (Jump Start, Coverage-as-a-Service) are quote-only.
  - [QA Wolf pricing](https://www.qawolf.com/pricing)
  - Conflict: an Aug 2026 roundup listed QA Wolf at "$0.01/AI credit, $0.15/runner minute", which suggests the pricing model changed recently. — [Rework](https://resources.rework.com/tools/ai-agents/best-ai-agents-for-qa-testing-2026)
  - Older third-party enterprise estimates were about $65K–$90K/year (unsourced). — [Medium via search](https://medium.com/@valentijnvanwynsberghe/i-tested-playwrights-new-ai-agents-against-ai-native-testing-platforms-here-s-what-i-found-250e36ba89dd)
- **Functionize (volatile):**
  - The live page shows Free $0, Growth $20/mo, Scale $100/mo and Enterprise custom.
  - Credits are shown in the hundreds of thousands to millions: Free 800,000/mo in the table but 400,000 in the FAQ, so the page contradicts itself. Extra credits are $10 per 200,000.
  - [Functionize pricing](https://www.functionize.com/pricing)
  - A 31 Jul 2026 check by a competitor recorded different tiers (Free 200 credits; Pro $20; Max $100; Team $40 or $200 per user). — [Bug0](https://bug0.com/knowledge-base/functionize-pricing)
  - Historical enterprise estimates were $30K–$100K+/yr. — [Autonoma (estimate)](https://getautonoma.com/blog/functionize-pricing)
- **Autify Aximo:** Free trial (2,000 one-time credits); Core $99/mo annual ($120 monthly); Team $450/mo annual ($550 monthly); Enterprise custom (on-prem). — [Autify pricing](https://autify.com/pricing). Third-party: Nexus Professional is from $400/mo or $3,600/yr (checked 31 Jul 2026). — [Bug0 (competitor)](https://bug0.com/knowledge-base/autify-pricing)
- **mabl:** not published. Third-party estimates are about $499/mo with 500 cloud-run credits at entry, and Enterprise above $40K/yr (explicitly unverified). Local and CI runs are free; cloud runs are metered. — [Autonoma (estimate)](https://getautonoma.com/blog/mabl-pricing); [PricingSaaS](https://pricingsaas.com/companies/mabl)
- **Testim:** a free Community plan; Essentials, Pro and Mobile are sales-quoted (no dollar amounts on 31 Jul 2026). Capterra shows a "$450" starting price, unverified. — [Bug0](https://bug0.com/knowledge-base/testim-pricing); [Capterra](https://www.capterra.com/p/165430/Testim/pricing/)
- **Applitools:** not published. Tiers are Starter, Public Cloud and Dedicated Cloud, billed in "Test Units"; Starter includes 50 free units. Third-party figures conflict: about $399/mo entry and $10K–$30K+/yr contracts; Starter at $969/mo; or $99–$199/mo. — [Argos (competitor)](https://argos-ci.com/blog/applitools-alternatives); [FitGap](https://us.fitgap.com/products/009527/applitools); [Vendr](https://www.vendr.com/marketplace/applitools)
- **Checksum:** "based on number of workflows being maintained… No per-seat fees. No per-run charges." No dollar figures. — [Checksum](https://checksum.ai)
- **Virtuoso:** no list prices. Tiers are sized by managed "Touchstone journeys": Launch 120, Growth 300, Scale 600, Enterprise 1,200; no per-test or per-run charges. — [Virtuoso pricing](https://www.virtuosoqa.com/pricing)
- **SmartBear Reflect:** dollar prices withheld. Premium has 5,000 credits/mo and 3 parallels; Advanced 20,000; Enterprise 40,000. A 14-day trial is offered. — [SmartBear Reflect pricing](https://smartbear.com/product/reflect/pricing/). SourceForge lists "from $100/mo" (unverified). — [SourceForge](https://sourceforge.net/software/product/SmartBear-Reflect/)
- **ACCELQ, Testsigma, Rainforest:** no published prices. ACCELQ on-prem has a minimum of 10 licenses. — [ACCELQ pricing](https://www.accelq.com/pricing/); [Testsigma pricing](https://testsigma.com/pricing); [Rainforest pricing](https://www.rainforestqa.com/pricing)
- **Stably:** cached Playwright action $0.0005; AI action $0.01; AI assertion $0.005; AI extraction $0.01. Aggregators claim a $39/mo entry plan (unverified). — [Stably pricing](https://stably.ai/pricing)
- **Octomind (historical, no longer purchasable):** Basic $89/mo (80 test cases), Pro $589/mo (300). — [rywalker](https://rywalker.com/research/octomind)
- **Vendor-reported metrics (all unverified):**
  - mabl: "up to 95%" less maintenance on one page vs. 85% on another. — [mabl auto-healing](https://www.mabl.com/auto-healing); [mabl AI test automation](https://www.mabl.com/ai-test-automation)
  - BrowserStack: 40% fewer build failures. — [press release](https://www.theweek.in/wire-updates/business/2025/11/18/dcm13-browserstack.html)
  - Checksum: about 70% of failures auto-resolved. — [Checksum](https://checksum.ai)
  - Virtuoso: 95% heal acceptance. — [Virtuoso FAQ](https://docs.virtuoso.qa/guide/getting-started/FAQs.html)
  - Functionize: up to 90% lower maintenance cost and over 1B agentic actions in 2024. — [Pulse 2.0](https://pulse2.com/functionize-profile-tamas-cser-interview/)
  - ACCELQ: 72% lower maintenance. — [ACCELQ](https://www.accelq.com/staging-accelq-vs-playwright/)
  - Momentic: over 95% cache hit rate; 300 ms vs more than 5 s per step. — [Momentic blog](https://momentic.ai/blog/teaching-browser-agents-user-intent)
  - Octomind: 78% fewer false positives. — [rywalker](https://rywalker.com/research/octomind)

### Inferences
- A one-time source license would be unique on pricing model. It would also forgo the recurring revenue every competitor relies on, and buyers will compare it against free options: the Playwright healer agent and DIY.
- Grid vendors bundle healing into existing grid spend (BrowserStack Pro is $225 vs $175 per parallel per month without it). This makes healing look like a roughly $50/parallel/month upsell, a useful reference price for a "healing-only" product.

### Gaps
- No official dollar pricing for mabl, Testim, Applitools, Checksum, Virtuoso, ACCELQ, Testsigma or Rainforest. Third-party estimates conflict.
- The Functionize credit figures on its own page are internally inconsistent.

---

## Q4. Acquisitions, shutdowns, pivots and rebrands (2024–2026)

### Takeaway
The segment is consolidating and churning. Octomind, the most Playwright-code-native AI maintenance startup, shut down in May 2026 citing a lack of market validation. LambdaTest rebranded to TestMu AI. SmartBear absorbed Reflect and launched BearQ. Tricentis keeps buying AI capabilities (SeaLights in 2024, Tabnine's test agent in 2026). Sauce Labs retired its AutonomIQ-based low-code product.

### Cited Findings
- **Octomind shutdown:** a farewell letter dated 23 April 2026 said the service would end at the end of May 2026 and the company would close at the end of June 2026. "In the end, we didn't find the market validation we needed to keep going." It had raised a $4.8M (€4.5M) seed led by Cherry Ventures in April 2024. — [rywalker research note](https://rywalker.com/research/octomind); [RFP.wiki](https://www.rfp.wiki/artificial-intelligence/octomind)
- After the shutdown, octomind.dev no longer resolved as of 24 Sep 2026 (my own fetch on 2026-10-21 also failed with DNS ENOTFOUND). The CLI that exported Playwright code stopped working. — [AI QA Directory status page](https://aiqadirectory.com/status/); [releaseworthy](https://releaseworthy.app/octomind-bugster-dogq-alternatives/)
- **Other shutdowns:** Tusk sunset 10 June 2026; DogQ winding down from 1 Sep 2026; Sauce Labs Low Code (from AutonomIQ) reached end of life 1 Sep 2025 (users pointed to Sauce AI Test Authoring); Operative/web-eval-agent archived 27 Jun 2026. — [AI QA Directory shutdown list (24 Sep 2026)](https://aiqadirectory.com/blog/ai-testing-tools-shut-down/)
- **Rebrand:** LambdaTest became TestMu AI on 12 Jan 2026 and repositioned as an "agentic quality engineering platform". The KaneAI name was retained. — [Channel Insider](https://www.channelinsider.com/ai/lambdatest-rebrands-to-testmu-ai/); [AI QA Directory status](https://aiqadirectory.com/status/)
- **Acquisitions:** Tricentis bought the Tabnine test agent (30 Jul 2026) and SeaLights (18 Jul 2024). SmartBear bought Reflect (25 Jan 2024) and QMetry (3 Dec 2024). Harness bought Relicx and renamed it Harness AI Test Automation (Aug 2024, vendor-stated). CloudBees bought Launchable (7 Aug 2024). — [AI QA Directory acquisitions table (24 Sep 2026)](https://aiqadirectory.com/blog/ai-testing-tool-acquisitions/)
- **Pivots:**
  - SmartBear launched BearQ (Mar 2026). — [BusinessWire](https://www.businesswire.com/news/home/20260318380812/en/SmartBear-Introduces-BearQAutonomous-Testing-for-Software-Applications-Sets-New-Standard-for-Application-Integrity)
  - Tricentis launched Agentic Test Automation and remote MCP servers (Jun 2025). — [BusinessWire](https://www.businesswire.com/news/home/20250624859994/en/Tricentis-Leads-New-Era-of-Agentic-AI-to-Scale-Enterprise-Grade-Autonomous-Software-Quality)
  - Checksum repositioned as a "testing buddy" for coding agents. — [Checksum](https://checksum.ai)
  - Katalon now runs existing Playwright suites (Oct 2026). — [Katalon webinar](https://katalon.com/webinars/bring-playwright-into-katalon)
  - QA Wolf moved to published per-run pricing. — [QA Wolf pricing](https://www.qawolf.com/pricing)
  - Functionize relaunched as self-serve "Studio" with credits. — [Functionize pricing](https://www.functionize.com/pricing)
- **Funding of a direct comparable:** Momentic raised a $15M Series A (Nov 2025). — [TechCrunch](https://techcrunch.com/2025/11/24/momentic-raises-15m-to-automate-software-testing)

### Inferences
- Octomind's failure is directly relevant. It shipped Playwright-code-native, review-first auto-fix and still could not find enough demand. That risk applies to any "maintenance-only" Playwright product, especially now that Playwright ships a free healer agent and coding agents (Claude Code, Cursor) can fix locators on request.
- Consolidation into large platforms (Tricentis, SmartBear, BrowserStack, TestMu) suggests healing is becoming a bundled feature rather than a standalone purchase.

### Gaps
- I could not fetch the Octomind farewell letter itself (the domain is dead). The dates come from two secondary sources that agree with each other.
- No 2025–2026 acquisition or shutdown news was found for Rainforest QA, Functionize, mabl, Applitools, Autify, Virtuoso, ACCELQ, Testsigma, Checksum or QA Wolf. That absence was not exhaustively checked.

---

## Q5. Independent evidence and user complaints about self-healing (false heals, lock-in, cost)

### Takeaway
Independent evidence is thin, but it points one way: **unsupervised healing picks the wrong element roughly 1 time in 4** in a controlled benchmark. The single hands-on practitioner trial found Katalon healing unhelpful. Recurring complaints are masked defects, poor auditability, platform lock-in (tests not in git) and opaque or high enterprise pricing. This supports the blueprint's emphasis on approval and preflight, and is a vulnerability for vendors that heal silently.

### Cited Findings
- **Malhotra benchmark (SD Times, 2 Sep 2026):** 136 controlled UI perturbations, 2 applications, 4 resolver approaches. Unsupervised healing "resolved the wrong element roughly one time in four". Recommended metrics are false-heal rate, test-oracle preservation, review rate and time-to-approval, with high-risk tests under human review and repairs kept "observable, reversible". — [SD Times](https://sdtimes.com/?p=61093)
- Secondary reporting of the same work: an LLM healer recovered 55–68% of broken locators on Supabase Studio and Grafana, and about 26% of its repairs "passed but was wrong". I could not locate the primary paper. — [Analytics Insight](https://www.analyticsinsight.net/artificial-intelligence/suneet-malhotra-why-self-healing-test-systems-still-need-human-judgment)
- **Academic:** a systematic review with an empirical tool assessment found the tested AI tool "not fully capable of repairing (healing) all locators" and unable to handle large suites. — [arXiv 2409.00411](https://arxiv.org/pdf/2409.00411). A March 2026 preprint proposes a non-LLM, accessibility-tree-based Playwright healing hierarchy (getByRole, then data-testid, ARIA, etc.). It validated 31/31 combinations on one demo site but reported no false-heal measure. — [arXiv 2603.20358](https://arxiv.org/abs/2603.20358)
- **Practitioner trial (Ministry of Testing, 23 Mar 2024, now dated):** in a Katalon trial, deliberate locator changes produced no repair suggestions. The one suggestion offered "did not correct the faulty case". The author concluded "most tools do not live up to their claims". — [Ministry of Testing thread](https://club.ministryoftesting.com/t/day-20-learn-about-ai-self-healing-tests-and-evaluate-how-effective-they-are/75314?page=2). This predates Katalon's 2026 AI healing.
- **Masked defects and auditability:** a review aggregator warns that mabl auto-heal "can mask unintended UI changes if teams do not review failed assertions carefully". — [RFP.wiki mabl](https://www.rfp.wiki/artificial-intelligence/mabl). A competitor relays Reddit complaints about tests passing after UI changes "without a clear record of what was healed". — [Autonoma (competitor)](https://getautonoma.com/blog/mabl-alternative-for-small-engineering-teams). Vendors' own docs concede the same risk: TestMu says healing "may also mask real issues"; BrowserStack says healed tests should be reviewed. — [TestMu docs](https://www.lambdatest.com/support/docs/playwright-auto-healing/); [BrowserStack self-hosted docs](https://www.browserstack.com/docs/automate-self-hosted/playwright/self-healing)
- **Lock-in:** teams leaving ACCELQ cite "cost at scale, no AI coding agent integration, and tests locked inside a vendor platform rather than their git repo". This is a competitor's claim. — [Shiplight (competitor) via search](https://www.shiplight.ai/api/blog/best-accelq-alternatives/raw). Reflect does not generate portable Playwright code. — [Stork via search](https://www.stork.ai/en/reflect-2)
- **Market framing:** the market has split into "locator fallback (rule-based, predictable)" and "intent-based resolution (AI-driven, handles larger changes)" (vendor blog, April 2026). — [Shiplight](https://www.shiplight.ai/blog/best-self-healing-test-tools)
- **Approval gates are rare:** a third-party roundup (17 Aug 2026) found clearly documented human-approval gates only for Applitools Autonomous, testRigor and QA Wolf's managed tier. For mabl, Katalon AI, Momentic, Functionize and Autify a gate was "Not documented as a mandatory gate". — [Rework](https://resources.rework.com/tools/ai-agents/best-ai-agents-for-qa-testing-2026). Note that this conflicts with Katalon's own docs, which do have approve/discard; see Q1.

### Inferences
- A product that heals with a confidence threshold, records every heal in a versioned registry, and requires approval before healed locators become canonical directly addresses the one independently measured failure mode (about a 25% false-heal rate). This is the strongest evidence-based differentiation angle.
- The "AI-last" ordering (deterministic strategies first, LLM only on miss) matches what Katalon, mabl and Momentic converged on. It is table stakes, not a differentiator.

### Gaps
- No G2, Capterra or Gartner review text could be fetched directly. Complaint evidence comes from aggregators, competitor blogs and one forum thread.
- No independent benchmark compares named commercial vendors' heal accuracy. The Malhotra study deliberately does not rank vendors.

---

## Q6. Gap assessment for a self-hosted TypeScript/Playwright "locator maintenance engine" (preflight + same-run healing + AI-last + versioned registry + one-time source license)

### Takeaway
A **narrow but real gap** exists. No vendor found sells a self-hosted, source-available, in-repo engine that (a) works on existing Playwright/TS suites without a vendor grid or CLI, (b) heals in the same run, (c) keeps a versioned, branch-aware locator registry in the customer's git, and (d) gates heals through review. Threats to defensibility are strong, though: the free Playwright healer agent, coding agents, grid vendors bundling healing, Stably's drop-in SDK, and Octomind's demand-side failure.

### Cited Findings (each a capability comparison drawn from the sources above)
- **Works with existing Playwright TS code at runtime:**
  - BrowserStack: grid-only, Chromium-only, Pro plan, "limited capacity". — [BrowserStack Playwright docs](https://www.browserstack.com/docs/automate/playwright/self-healing)
  - TestMu: grid-only, via the CDP endpoint. — [TestMu docs](https://www.lambdatest.com/support/docs/playwright-auto-healing/)
  - Stably: SDK import plus their CLI, SaaS-metered. — [Stably SDK](https://docs.stably.ai/stably-sdk/overview.md); [Stably pricing](https://stably.ai/pricing)
- **Works with existing Playwright code via patching:** Playwright healer agent (free, OSS) — [Playwright docs](https://playwright.dev/docs/test-agents); BrowserStack PR/MCP — [BrowserStack docs](https://www.browserstack.com/docs/automate/playwright/self-healing); Checksum and QA Wolf, but on tests *they* generate and run — [Checksum](https://checksum.ai); [QA Wolf](https://www.qawolf.com/pricing)
- **Versioned, branch-isolated locator cache:** Momentic only, inside its own platform. — [Momentic blog](https://momentic.ai/blog/teaching-browser-agents-user-intent)
- **Self-hosted/on-prem options exist only as enterprise editions of proprietary platforms:** Katalon Enterprise ([pricing](https://katalon.com/pricing)), ACCELQ (min 10 licenses, [pricing](https://www.accelq.com/pricing/)), Testsigma Enterprise and CE ([pricing](https://testsigma.com/pricing)), Autify Enterprise ([pricing](https://autify.com/pricing)), and BrowserStack's self-hosted grid (beta healing, [docs](https://www.browserstack.com/docs/automate-self-hosted/playwright/self-healing)).
- **No vendor offers a one-time source-code license;** all models are subscription, credit or usage-based (see Q3).

### Inferences
- **Most defensible wedge:** regulated or air-gapped teams that already own large Playwright/TS suites and cannot send DOM, screenshots or page source to a SaaS. That data is exactly what Katalon's LLM healing and BrowserStack's agent collect. These teams would value deterministic preflight reconciliation, in-repo audit trails, and BYO-LLM or no-LLM operation. Supporting evidence is the accessibility-tree, zero-LLM approach in arXiv 2603.20358 and Katalon's cost warnings about screenshot inputs.
- **Weakest points:**
  - (1) The Playwright healer agent, plus Claude Code/Cursor, gives "good enough" patch-based healing for free.
  - (2) A one-time license limits revenue for ongoing compatibility work as Playwright releases monthly; even Playwright says agent definitions must be regenerated on each update.
  - (3) Grid vendors can extend runtime healing to all browsers and languages and bundle it.
  - (4) Octomind's closure signals weak willingness to pay for maintenance-only tooling.
- **"Preflight DOM reconciliation" appears unclaimed** by any vendor surveyed. It can be framed as reducing false heals and runtime overhead, which both BrowserStack and TestMu concede.

### Gaps
- No primary data on market size or willingness to pay for self-hosted Playwright healing.
- No vendor discloses heal-precision metrics against ground truth. Every published number is a repair rate, an acceptance rate or a maintenance-reduction claim.
