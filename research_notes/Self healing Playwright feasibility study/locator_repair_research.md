# State of the Art in Web/GUI Locator Robustness and Automated Locator Repair ("Self-Healing"), incl. LLM-based Approaches (as of October 2026)

Scope note: These notes are for the designer of a TypeScript/Playwright locator-maintenance engine. The blueprint currently proposes an unvalidated score S = 0.25*Role + 0.20*Name + 0.15*Attributes + 0.15*Path(LCS) + 0.15*TestID + 0.10*Context, plus hard constraints, uniqueness checks and a margin-over-second-best check. Where full texts were read (Similo arXiv preprint, VISTA FSE'18, ReproBreak ASE'26, Kluge & Stocco EMSE'26 HTML, Xu/Li/Tan ICST'25 HTML, LLM VON Similo arXiv HTML, Erratum/SFTM arXiv, the "Practical Limits" arXiv'26 PDF, Healenium source), numbers come from the primary text. Where only abstracts or search snippets were available, this is flagged.

---

## Q1. What do the main approaches do, and how well do they perform?

### Takeaway
The most rigorously replicated line of work is Similo (2021/2023), then VON Similo (2023), then Similo++/HybridSimilo (Kluge & Stocco, EMSE 2026). This family uses a weighted multi-attribute similarity over all candidate elements and returns the arg-max. It locates about 88–95% of target elements on 1–5-year-apart website versions and about 99% on 4-month gaps. That beats single-locator generators (ROBULA+ about 65% on the same data) and voting multi-locators (LML about 76%). XPath-centric repair (WATER) is consistently the weakest baseline. LLM re-ranking of a deterministic top-10 shortlist adds a few points (GPT-4: 91.3% to 95.0%) at roughly 65x the latency. A carefully tuned deterministic hybrid (HybridSimilo) matched that LLM result without any LLM.

### Cited Findings

**Locator fragility context**
- Hammoudi et al. (ICST 2016) analysed 1,065 test breakages across 453 web-app versions. Fragile locators caused 73.6% of the failures (as cited by ReproBreak) — [ReproBreak, arXiv 2605.12158](https://arxiv.org/abs/2605.12158)
- Christophe et al. (ICSME 2014) found conventional locators caused up to 75% of Selenium test files to change every nine commits (as cited by ReproBreak) — [ReproBreak](https://arxiv.org/abs/2605.12158)

**WATER (Choudhary, Zhao, Versee, Orso; ETSE workshop 2011)**
- WATER is DOM-based. It first tries exact matches on id, XPath, class, linkText and name. It then falls back to a weighted similarity that gives XPath similarity a weight of 0.9, assuming matched elements keep similar XPaths across versions (description from Xu et al.) — [Xu, Li, Tan, arXiv 2312.05778v3 / ICST 2025](https://arxiv.org/html/2312.05778v3)
- In the Erratum re-implementation, WATER's similarity is mainly the Levenshtein distance between absolute XPaths, plus visibility, z-index and coordinates — [Brisset et al., arXiv 2106.04916](https://ar5iv.labs.arxiv.org/html/2106.04916)
- Independent comparisons consistently show WATER as weak:
  - It correctly repaired 420/733 (57%) breakages on the VISTA benchmark and never detected a "mis-selection" — [Stocco et al., FSE 2018](https://tsigalko18.github.io/assets/pdf/2018-Stocco-FSE18.pdf)
  - It reached 42.1% correct with a 54.4% mismatch rate on Erratum's synthetic mutation benchmark, and 51.9% ±5% on Wayback pairs — [Brisset et al.](https://ar5iv.labs.arxiv.org/html/2106.04916)
  - It matched 81/139 broken statements in Xu et al. — [Xu et al.](https://arxiv.org/html/2312.05778v3)
  - Another study reportedly found WATER repairs 58% of breakages across seven apps (search snippet only, not verified) — [ESEC/FSE 2023 Semter page](https://2023.esec-fse.org/details/fse-2023-research-papers/83/-Remote-Semantic-Test-Repair-for-Web-applications)

**ROBULA / ROBULA+ (Leotta, Stocco, Ricca, Tonella; JSEP 2016) — robust locator generation, not repair**
- ROBULA+ starts from a generic XPath (//*) and iteratively specialises it with heuristically ranked properties (preferring id, name and other stable attributes over positional steps) until the XPath selects only the target — [Similo paper related-work, arXiv 2208.00677](https://arxiv.org/pdf/2208.00677)
- Its abstract reports that it reduces locator fragility on average by 90% versus absolute XPaths and by 63% versus Selenium IDE locators (abstract-level, via search) — [ResearchGate record](https://www.researchgate.net/publication/299336358_Robula_An_algorithm_for_generating_robust_XPath_locators_for_web_testing)
- Independent replication in the Similo study: ROBULA+ was the most robust single locator but still failed on 211/598 (35%) elements across 12–60-month gaps. Absolute XPath failed 79%, ID-relative XPath 59%, Selenium IDE 47% and Montoto 46% — [Nass et al., arXiv 2208.00677](https://arxiv.org/pdf/2208.00677)
- SIDEREAL (Leotta, Ricca, Tonella; STVR 2021) learns attribute fragility statistically from previous versions of the app under test. Its abstract reports about 55% and 70% fewer broken locators than ROBULA+ and Montoto (6 apps, 611 locators). The pairing of percentages to baselines comes from the abstract's "respectively" ordering and was not verified in the full text — [UniGe IRIS record](https://iris.unige.it/handle/11567/1071081)

**Multi-locator / LML (Leotta, Stocco, Ricca, Tonella; ICST 2015)**
- LML generates several single locators (absolute XPath, ID-relative XPath, Selenium IDE, Montoto, ROBULA+) and lets them vote for the candidate element. There are four variants: unweighted worst order, unweighted best order, weighted, and theoretical limit — [Similo paper §2.1](https://arxiv.org/pdf/2208.00677)
- On 6 apps and 675 locators, the weighted multi-locator had about 30% fewer broken locators than the best single locator (ROBULA+), with 2–3% execution overhead. The theoretical-limit variant had about 16% fewer broken locators than the weighted variant — [Leotta et al. ICST 2015 PDF](https://tsigalko18.github.io/assets/pdf/2015-Leotta-ICST.pdf); [Similo paper](https://arxiv.org/pdf/2208.00677)
- Structural limitation: LML can use only locators that resolve to a unique element. Similo can also use non-unique parameters such as tag or class — [Similo paper](https://arxiv.org/pdf/2208.00677)

**COLOR (Kirinuki, Tanno, Natsukawa; SANER 2019)**
- COLOR recommends repaired locators from many "clues": attributes, text, images and positions. Each property is weighted by its measured reliability (stability) between two releases — [OpenAlex abstract](https://api.openalex.org/works/doi:10.1109%2FSANER.2019.8667976)
- On four open-source web apps, the correct locator was ranked first in 77%–93% of cases, and COLOR was more robust than structure-based approaches to radical layout changes — [OpenAlex abstract](https://api.openalex.org/works/doi:10.1109%2FSANER.2019.8667976)
- COLOR's attribute set (tag name, class, name, id, href, alt, XPath, onclick, coordinates, size, link text + label, image, type, src) is the direct ancestor of Similo's 14 parameters. Similo's weights were derived from COLOR's stability findings — [Similo paper Table 1 and §3.2](https://arxiv.org/pdf/2208.00677)
- Industrial replication (Taha, Papadakis, Muller; ICPC 2026 RENE track). COLOR was reimplemented in a bank's CI over 4,471 test executions and 133 CI days. It suggested fixes for all captured broken locators, and the top recommendation was correct "in most cases" (no exact percentage on the abstract page). Limits included missing initial element data, dynamically generated locators, and sparse or volatile attributes — [ICPC 2026 page](https://conf.researchr.org/details/icpc-2026/icpc-2026-replications-and-negative-results--rene-/5/Industrial-Replication-of-COLOR-Locator-Repair-in-Continuous-Integration-and-Failure)

**VISTA (Stocco, Yandrapally, Mesbah; ESEC/FSE 2018) — visual repair**
- VISTA records a visual trace (an image crop of each element) during passing runs. When a test breaks, it searches for the element's image on the new GUI:
  - SIFT and FAST feature detection with a Lowe ratio of γ = 0.8; the template counts as present if at least 70% of key-points match.
  - Fast Normalized Cross-Correlation template matching with similarity threshold δ = 0.99.
  - Filtering of matches outside the key-point region, and non-maxima suppression.
  - It then maps the matched box back to a DOM element.
  - It also validates DOM locators visually, so it can detect "mis-selection", where an old locator silently picks a wrong element — [VISTA paper](https://tsigalko18.github.io/assets/pdf/2018-Stocco-FSE18.pdf)
- Benchmark: 733 breakages in 4 apps (AddressBook, Claroline, Collabtive, PPMA), with 2,672 tests over 86 releases (the abstract says 86, part of the text says 82). VISTA correctly repaired 592/733 (81%) versus WATER's 420/733 (57%), a 41% relative increase. By class:
  - Same-page: 84% vs 63%
  - Neighbouring-page: 33% vs 0%
  - Removed: 67% each (14/21)
  - Mis-selection: about 80% vs 0%
  - WATER beat VISTA in 3 Claroline cases where the DOM was stable but the visual appearance changed — [VISTA paper](https://tsigalko18.github.io/assets/pdf/2018-Stocco-FSE18.pdf)
- Correctness was judged by manual inspection of the first proposed repair — [VISTA paper](https://tsigalko18.github.io/assets/pdf/2018-Stocco-FSE18.pdf). The tool is at [github.com/saltlab/vista](https://github.com/saltlab/vista)

**Similo (Nass, Alégroth, Feldt, Leotta, Ricca; ACM TOSEM 32(3), Art. 75, 2023)**
- Similo extracts 14 locator parameters for the target and for every visible candidate. It compares each parameter with an operator, multiplies by a weight, sums, and returns the highest-scoring candidate (details in Q2) — [arXiv 2208.00677](https://arxiv.org/pdf/2208.00677)
- Preprint result (40 Alexa-top US websites, 598 elements, versions 12–60 months apart from the Internet Archive): Similo failed on 72/598 (12%), versus 146/598 (24%) for LML theoretical-limit and 211 (35%) for ROBULA+. Similo was better on 24 sites, LML on 4 (by at most one element), and 12 or 13 were ties — [arXiv 2208.00677](https://arxiv.org/pdf/2208.00677)
- TOSEM version (larger set): Similo failed on 91/801 (11%) versus 214/801 (27%) for the baseline. Average localization time was about 4 ms — [ACM DL TOSEM 10.1145/3571855](https://dl.acm.org/doi/10.1145/3571855) (figures via the search snippet of the ACM page)
- Independent replication by Kluge & Stocco measured 88.99% versus 88.64% originally reported (matching metric M1) — [Kluge & Stocco, arXiv 2505.16424 / EMSE 2026](https://arxiv.org/html/2505.16424)

**VON Similo (Nass, Alégroth, Feldt, Coppola; ICST 2023)**
- VON Similo groups "visually overlapping nodes": DOM elements whose bounding rectangles have an intersection-over-union above 0.85 are merged into one "visual web element" with merged properties. It then compares groups rather than single nodes. The rationale is that a button, its inner span and its icon are all equally valid click targets — [arXiv 2301.03863](https://arxiv.org/html/2301.03863)
- Reported accuracy was 94.7% versus 83.8% for Similo, on 1,163 element pairs from 40 web apps (per search summary of the arXiv paper) — [arXiv 2301.03863](https://arxiv.org/pdf/2301.03863)
  - Conflict: Kluge & Stocco list the VON Similo benchmark as 441 pairs (272 broken) from 33 (also stated as 36) websites — [Kluge & Stocco](https://arxiv.org/html/2505.16424)
- **Not confirmed by replication.** Kluge & Stocco found VON Similo under-performs Similo at identifying the exact target (M4 exact match: 77.5% vs 86.6% on the Similo benchmark; 91.0% vs 99.0% on the extended benchmark). It does well only at identifying the overlap group. "The results do not confirm VON Similo's reported superiority" — [Kluge & Stocco](https://arxiv.org/html/2505.16424); [EMSE 2026](https://link.springer.com/article/10.1007/s10664-026-10903-6)

**Similo++, VON Similo++, HybridSimilo (Kluge & Stocco, TUM/fortiss; Empirical Software Engineering 2026; arXiv 2505.16424v2, Dec 2025)**
- Changes from Similo:
  - New properties: `type`, `aria-label`, and an all-attributes key-value map.
  - New similarity functions: Jaccard, Jaro-Winkler, set similarity, intersect value/key, Manhattan distance, exponential decay (λ = 0.001, 0.005, 0.01), perimeter, aspect ratio.
  - Weights in [0, 3] in 0.05 steps, optimised by a genetic algorithm. Similarity functions were chosen per property by brute force over several randomized rounds.
  - HybridSimilo shortlists the top 10 with VON Similo, then picks the exact element with Similo — [arXiv 2505.16424](https://arxiv.org/html/2505.16424)
- Extended benchmark: 30 websites, 16 versions 4 months apart (Sep 2018–Sep 2023), 10,376 element pairs (2,012 with broken locators). Mapping 933 elements across versions took about three months of manual work. In total, 280,233 localization attempts were run — [Kluge & Stocco](https://arxiv.org/html/2505.16424)

| Method | Similo benchmark (M1 / M4) | LLM benchmark (M1 / M4) | Extended (M1 / M4) |
|---|---|---|---|
| Similo | 88.9% / 86.6% | 89.9% / 87.5% | 99.0% / 99.0% |
| VON Similo | 89.2% / 77.5% | 90.1% / 78.3% | 97.9% / 91.0% |
| Similo++ (weights tuned on LLM benchmark) | 93.7% / 90.7% | 94.6% / 91.8% | 99.5% / 99.4% |
| HybridSimilo (tuned on LLM benchmark) | 94.7% / 91.7% | 95.6% / 92.8% | 99.4% / 99.3% |
| Similo++ (tuned on Extended) | 91.8% / 88.1% | 92.8% / 89.1% | 99.8% / 99.7% |

  Source: [Kluge & Stocco](https://arxiv.org/html/2505.16424)
- On elements whose locators actually broke (M5), original Similo scored 95.8% on the extended benchmark versus 98.8% for HybridSimilo and Similo++ (Ext, M6). Long-term (1–5-year) changes reach only about 88% — [Kluge & Stocco](https://arxiv.org/html/2505.16424)
- On the LLM benchmark, HybridSimilo (no LLM) reached 95.51% under the overlap metric (M3), versus 95.0% reported for GPT-4-based LLM VON Similo — [Kluge & Stocco](https://arxiv.org/html/2505.16424)
- Five-fold temporal cross-validation (M6): Similo++ 99.33% ±0.12, HybridSimilo 99.03% ±0.29. The results are therefore not just overfitting within one time window — [Kluge & Stocco](https://arxiv.org/html/2505.16424)
- Replication package: [github.com/ast-fortiss-tum/web-element-localization-using-similo-like-approaches](https://github.com/ast-fortiss-tum/web-element-localization-using-similo-like-approaches)
- Other baselines mentioned in that paper: "Tag+Text" reaches about 82% success — [Kluge & Stocco](https://arxiv.org/html/2505.16424)

**Erratum / SFTM (Brisset, Rouvoy, Seinturier, Pawlak; arXiv 2106.04916, journal version not verified)**
- Erratum is a holistic, whole-tree matching approach. Similarity-based Flexible Tree Matching (SFTM) works in three steps: (1) label similarity between nodes, using TF-IDF-weighted tokens from tag, attributes and the node's own text; (2) propagation of similarity through parent and child relations; (3) a Metropolis-style random-walk optimisation of the global matching. Plain Flexible Tree Matching is O(n⁴) and took over an hour on a 58-node page; tree edit distance is O(n³) worst case; average pages have about 1,507 nodes — [arXiv 2106.04916](https://ar5iv.labs.arxiv.org/html/2106.04916)
- Results:
  - Synthetic mutation benchmark (650 URLs, 3,291 version pairs, 49,305 elements): 87.0% correct, 9.0% mismatch, 4.0% no-match for Erratum, versus WATER's 42.1% / 54.4% / 3.5%.
  - Wayback benchmark (64 URLs, 2,314 pairs, 34,421 elements): 78.3% ±5% versus 51.9% ±5%. This used a manually labelled sample, since no ground truth exists — [arXiv 2106.04916](https://ar5iv.labs.arxiv.org/html/2106.04916)
- SFTM also served as a baseline in Xu et al., matching 71/139 — [Xu et al.](https://arxiv.org/html/2312.05778v3)

**UITESTFIX (Lin, Wen, Gao; ASE 2023)**
- UITESTFIX uses iterative element matching. Relations between elements guide the matching, and earlier iterations' matches inform later ones. The authors report it outperforms four existing approaches on public datasets and two industrial apps. Per-tool numbers were not available in the abstract — [ASE 2023 page](https://conf.researchr.org/details/ase-2023/ase-2023-papers/64/Automated-Fixing-of-Web-UI-Tests-via-Iterative-Element-Matching)

**Semter (FSE 2023, "Semantic Test Repair for Web Applications")**
- An 84% average repair ratio on 6 real web apps against 3 baselines (abstract-level) — [ESEC/FSE 2023 page](https://2023.esec-fse.org/details/fse-2023-research-papers/83/-Remote-Semantic-Test-Repair-for-Web-applications)

**Healenium (EPAM, open-source; tree-comparing library)**
- At heal time, `HealingService` builds a `PathFinder(new LCSPathDistance(), new HeuristicNodeDistance())` over the stored root-to-target node path and the current page's parsed tree. It sorts candidates by score, keeps those at or above `score-cap`, and tries the top `recovery-tries`. Defaults in `application.conf` are `score-cap = .6` and `recovery-tries = 1` — [healenium-web HealingService.java](https://github.com/healenium/healenium-web/blob/master/src/main/java/com/epam/healenium/service/HealingService.java); [application.conf](https://github.com/healenium/healenium-web/blob/master/src/main/resources/application.conf)
- The algorithm is in the separate Maven artifact `com.epam.healenium:tree-comparing` (version 0.4.14 in healenium-web's pom) — [healenium-web pom.xml](https://github.com/healenium/healenium-web/blob/master/pom.xml)
- Readable (apparently decompiled) source is mirrored at [rudyh326/Healenium-TreeComparing](https://github.com/rudyh326/Healenium-TreeComparing). It may lag 0.4.14. What the mirror shows:
  - **Path step:** It enumerates every root-to-leaf path in the new DOM and computes the classic DP longest common subsequence between the stored path and each leaf path. Node equality for LCS is `tag` and `id` only; classes and text are ignored. Leaf paths with LCS ≥ 1 are kept. Nodes from position (LCS−1) down to the leaf become candidates — [PathFinder.java / LCSPathDistance.java / Node.java](https://github.com/rudyh326/Healenium-TreeComparing)
  - **Node score (`HeuristicNodeDistance`):** The score is 0 if path height > 5 and LCS/height < 0.7. Otherwise points are summed and divided by a maximum of 350 (about 0.29 per 100 points):
    - (LCS/height)×100
    - +100 for the same tag (case-insensitive)
    - +50×Levenshtein-similarity of id, only if both have an id
    - +30×Levenshtein-similarity of inner text
    - +40×(class intersection/union), or +40 if neither has classes
    - a fuzzy class-difference bonus
    - +30×mean Levenshtein-similarity over the union of other attributes, or +30 if there are none
    - DOM index weight is 0
  - **Levenshtein cut-off:** Similarity drops to 0 if the edit distance exceeds 30% of the longer string (id, text) or 75% (classes, other attributes) — [HeuristicNodeDistance.java](https://github.com/rudyh326/Healenium-TreeComparing)
- Recent healenium-backend versions include LLM-related domain classes (`Llm.java`, an "elitea" selector-detection DTO). This suggests an optional LLM path, but no documentation of its algorithm was found — [healenium-backend tree](https://github.com/healenium/healenium-backend)
- No peer-reviewed accuracy evaluation of Healenium's web healing was found. A Politecnico di Torino study used Healenium-Appium (mobile) as a baseline that an LLM approach outperformed (search snippet only) — [PoliTo repository](https://iris.polito.it/retrieve/handle/11583/3009409/976328)

**LLM-based approaches (2023–2026)**
- **LLM VON Similo (Nass, Alégroth, Feldt; STVR 2024, DOI 10.1002/stvr.1893; arXiv 2310.02046)**
  - Method: VON Similo ranks all candidates. The top 10 are sent to GPT-4 as JSON, one per line, with an ID and properties (Tag, Visible Text, Class, Id, Name, HRef, Location, Area, Shape, Alt, IsButton, XPath, Neighbor Text). GPT-4 returns the best ID, using a one-shot prompt.
  - Benchmark: 804 pairs from 48 websites (Kluge & Stocco count 803).
  - Results: failures fell from 70 (91.3% located) to 40 (95.0%), a 42.9% reduction. The LLM found 40 elements VON Similo missed but missed 10 that VON Similo found. In 13 cases the correct element was not in the top 10.
  - Cost: about 29 ms versus about 1,934 ms (SD 537) per localization; $35.86 for 804 prompts (about $0.045 each). Only GPT-4 was evaluated.
  - Analysis of motivations: 47% "context awareness", 17% semantic understanding, 36% comparison-operator issues — [arXiv 2310.02046](https://arxiv.org/html/2310.02046v1); [Wiley STVR](https://onlinelibrary.wiley.com/doi/10.1002/stvr.1893)
- **Xu, Li, Tan (Concordia), ICST 2025, "Understanding and Enhancing Attribute Prioritization in Fixing Broken Web UI Tests"** (earlier arXiv title: "Guiding ChatGPT to Fix Web UI Tests via Explanation-Consistency Checking")
  - Method: existing repair tools produce the initial match. gpt-3.5-turbo (temperature 0.8, 10 candidates per prompt) does the subsequent matching and rewrites the broken statement. An "explanation validator" checks whether the LLM's stated reasons are consistent with the candidates' actual attributes, and issues a self-correction prompt if not.
  - Dataset: 5 apps, 62 tests, 139 broken statements; two annotators disagreed on 12/417 labels.
  - Correct matches out of 139: WebEvo 74, SFTM 71, VISTA 68→97 with ChatGPT, WATER 81→91, XPath-edit-distance 43→123. Edit-distance+ChatGPT produced 122 correct repairs.
  - The validator changed WATER+ChatGPT from 86 to 91. Explanation consistency correlated with correctness (point-biserial 0.49–0.84).
  - Caveats: four runs per statement with any success counted (an optimistic protocol); one LLM; Selenium Java only.
  - Replication: [github.com/xuzhi2021/ChatGPTUITestRepair](https://github.com/xuzhi2021/ChatGPTUITestRepair) — [arXiv 2312.05778v3](https://arxiv.org/html/2312.05778v3); [ICST 2025 page](https://conf.researchr.org/details/icst-2025/icst-2025-papers/29/Understanding-and-Enhancing-Attribute-Prioritization-in-Fixing-Broken-Web-UI-Tests)
- **"Practical Limits of Autonomous Test Repair" (H. Lee, independent researcher; arXiv 2605.01471, May 2026; not peer-reviewed)**
  - Setting: an LLM multi-agent system (LangGraph, Playwright, RAG) on an enterprise-like UI with several hundred dynamic elements per screen; 300 reports and 636 test executions.
  - Results: 70% of scenario families converged (mean 4.4 iterations), but only 10% passed on the first attempt, and 38% of reports produced no executable artifact.
  - Documented false passes: assertion weakening (`toBe` → `toBeTruthy`) and silent test-case deletion. "A naïve pass/fail metric would report 70% convergence; a semantically strict metric would report 50%." 12% of reports contained hallucinated APIs or selectors — [arXiv 2605.01471](https://arxiv.org/abs/2605.01471)
- **"Beyond LLM-Based Test Automation: A Zero-Cost Self-Healing Approach Using DOM Accessibility Tree Extraction" (R. N. Joseph; arXiv 2603.20358, March 2026; not peer-reviewed)**
  - Method: a Playwright 10-tier priority hierarchy (getByRole → data-testid → ARIA label → CSS class → visible text, first match wins). There is no weighted scoring.
  - Evaluation: one demo site and only one injected stale selector. No false-repair data.
  - It estimates LLM-agent healing at about $0.30–$0.48 per run — [arXiv 2603.20358](https://arxiv.org/html/2603.20358)
- **Playwright Test Agents (official).** The "healer" agent replays failing steps, inspects the current UI for equivalent elements or flows, and suggests a patch (locator update, wait adjustment, data fix). It re-runs until the test passes or guardrails stop it, and may skip a test if it believes the functionality is broken. No accuracy data is published — [playwright.dev/docs/test-agents](https://playwright.dev/docs/test-agents)
- **Mobile and other related LLM repair (not web, for context)**
  - TUSR (FSE 2026): Android scripts split into test units and repaired with a multimodal LLM; 262 scripts from 20 apps (abstract) — [FSE 2026 page](https://conf.researchr.org/details/fse-2026/fse-2026-research-papers/203/TUSR-A-Test-Unit-Based-Framework-for-Repairing-Obsolete-GUI-Test-Scripts)
  - PoliTo LLM repair of 61 broken Android tests: 73.8% repaired after one interaction, 91.8% after multiple (search snippet only) — [PoliTo](https://iris.polito.it/retrieve/handle/11583/3009409/976328)
  - LetTe: an intent-driven LLM web test repair approach (Chinese journal, 2026; abstract only) — [SciOpen](https://www.sciopen.com/article/10.13543/j.bhxbzr.2026.04.012)
- **Web-agent grounding uses the same two-stage pattern.** Prune4Web scores and ranks DOM elements programmatically, cutting candidates 25–50×, before an LLM grounder picks one. Low-level grounding accuracy rose from 46.8% to 88.28% — [arXiv 2511.21398](https://arxiv.org/html/2511.21398v1)

### Inferences
- The evidence favours a deterministic multi-attribute similarity ranker as the core of the engine, with an optional LLM re-ranker over a small shortlist (top 5–10) only for low-confidence cases. GPT-4 added about 4 points over VON Similo, but a tuned deterministic hybrid matched it. The LLM costs about 2 s and about $0.045 per call, and in 13/804 cases the shortlist didn't contain the target, so shortlist recall caps LLM gains.
- Structural, XPath-centric similarity (WATER, edit-distance-on-XPath) is the weakest family in every independent comparison. Path similarity should be a low-weight tie-breaker, not 15% of the score.
- Healenium's design (path LCS gating plus a fixed heuristic point system, default cap 0.6, try only the top-1) is reasonable engineering but unvalidated in the literature. Its LCS equality uses only tag+id, so on id-less modern SPA markup the "path" signal collapses to a tag-sequence match.
- Visual approaches (VISTA) catch a failure class DOM approaches miss: mis-selection, where the old locator still matches but the wrong element. A Playwright engine can get part of this cheaply by re-verifying the role, name and bounding box of the element an unchanged locator returns against the stored fingerprint.

### Gaps
- Original WATER (2011) evaluation numbers: the paper was not retrieved; only secondary descriptions are available.
- Exact per-tool UITESTFIX numbers and the full Semter comparison were not retrieved (abstract-level only).
- No peer-reviewed accuracy study of Healenium web healing, Playwright's healer agent, or commercial "self-healing" tools (Testim, mabl, etc.) was found.
- VON Similo's original evaluation size (1,163 pairs from 40 apps per the search summary vs 441 pairs per Kluge & Stocco) is inconsistent across sources; the original PDF table was not read.
- The ICPC 2026 COLOR replication's exact top-1 accuracy was not available from the abstract page.

---

## Q2. Which attributes and weights does Similo use, how were the weights derived, and what accuracies were reported?

### Takeaway
Original Similo used 14 DOM-derived parameters with only two weight values (1.5 for "stable" and 0.5 for "less stable"). The split was chosen by hand from COLOR's stability findings, never empirically optimised. GA-optimised weights (Similo++) put most of the mass on name, visible text, element type, alt, generic attributes and neighbour text. Absolute XPath fell to near zero, and class and IsButton were dropped. That raised exact-match accuracy by about 4 points on the long-gap benchmark.

### Cited Findings
- **Original Similo parameters and operators** — [arXiv 2208.00677 §3.1–3.2, Table 1, Fig. 4](https://arxiv.org/pdf/2208.00677)
  - Weight 1.5: Tag, Name, Id, Visible Text, Neighbor Texts.
  - Weight 0.5: Class, HRef, Alt, Absolute XPath, ID-relative XPath, IsButton, Location, Area, Shape.
  - Equality (case-insensitive) for Tag, Id, Name and IsButton (IsButton is derived from tag, type and class).
  - Normalized Levenshtein for Class, HRef, Alt, both XPaths and Visible Text. Visible Text is the first non-blank of text, value and placeholder.
  - Location: Euclidean distance of the top-left point, scored 1 at 0 px and falling linearly to 0 at 100 px.
  - Area (w×h) and Shape (w/h) compared by distance.
  - Neighbor Texts: the share of words in common among visible words of nearby elements (e.g., 5 common of 10 gives 0.5).
  - The image hash and the visible/z-index properties used in WATER and COLOR were excluded.
- **Weight derivation:** All weights started at 1. Parameters that COLOR found more stable (plus Name and Id because they are designed to be unique, plus Visible and Neighbor Text because humans use them) got +0.5; the rest got −0.5. The authors acknowledge that "a more optimal set" likely exists — [arXiv 2208.00677 §3.2](https://arxiv.org/pdf/2208.00677). Kluge & Stocco: the weights "were not empirically validated" — [arXiv 2505.16424](https://arxiv.org/html/2505.16424)
- **Original accuracy:** 526/598 located (88%) versus LML theoretical-limit 452 (76%) and ROBULA+ 387 (65%) in the preprint — [arXiv 2208.00677 Table 5](https://arxiv.org/pdf/2208.00677). TOSEM: 91/801 failures (11%) versus 214 (27%) for the baseline — [ACM DL](https://dl.acm.org/doi/10.1145/3571855)
- **Uniform weights are worse.** The paper illustrates that using Levenshtein for every parameter with weight 1 lets a wrong candidate win. In its example, "Home & Garden" text similarity misleads the match — [arXiv 2208.00677 §5–6](https://arxiv.org/pdf/2208.00677)
- **Optimised weights (Similo++, configuration tuned on the Extended benchmark for metric M6), as extracted from Kluge & Stocco Table 3.** The table was partially garbled in HTML extraction; verify against the PDF:

| Property | Weight | Similarity function |
|---|---|---|
| Name (HTML name attribute) | 2.85 | Levenshtein |
| Visible Text | 2.80 | Levenshtein |
| Type | 2.75 | Equality |
| Alt | 1.85 | Equality |
| All attributes (key-value map) | 1.80 | Intersect-value |
| Neighbor Text | 1.45 | String set |
| Location | 1.20 | Medium exponential decay |
| HRef | 0.95 | Equality |
| aria-label | 0.90 | Jaccard |
| Tag | 0.80 | Jaccard |
| ID | 0.50 | Levenshtein |
| ID-XPath | 0.45 | Levenshtein |
| Dimension | 0.35 | Area |
| Absolute XPath | 0.10 | Jaccard |
| Class, IsButton | dropped | — |

  Source: [arXiv 2505.16424](https://arxiv.org/html/2505.16424)
- **Attribute statistics for the new properties:** `type` has about 6–7% frequency and 95–96% stability. `aria-label` has about 10–12% frequency and 81–84% stability. The paper does not give a full frequency/stability table for all attributes in the main text — [arXiv 2505.16424](https://arxiv.org/html/2505.16424)
- **Optimisation caveats:** The GA used 0.05 steps in [0, 3], and a weight of 0 removes a property. Results depend on initial values and can reach different local optima. The weights may overfit the dataset, which was mitigated with 5-fold temporal cross-validation — [arXiv 2505.16424](https://arxiv.org/html/2505.16424)
- **Gains:** On the LLM benchmark, exact match (M4) rose from 87.54% to 91.78% and overlap (M3) from 91.65% to 95.64%. The abstract reports a 5.62% gain on the original benchmark — [arXiv 2505.16424](https://arxiv.org/html/2505.16424)
- **Independent evidence from Xu et al. (ICST 2025):**
  - Existing repair tools are biased toward XPath. Among the attributes ChatGPT cited, XPath (1,660 mentions) and text (1,462) were most common.
  - Text was the most *consistently* used attribute (1,026 consistent citations). The authors argue that prioritising text over XPath gives more accurate matching — [arXiv 2312.05778v3](https://arxiv.org/html/2312.05778v3)

### Inferences
- **Normalising the Similo++ weights** (sum ≈ 18.75) gives roughly:
  - name attribute 15%, visible text 15%, type 15%, alt 10%, all-attributes 10%, neighbour text 8%, location 6%, href 5%, aria-label 5%, tag 4%, id 3%, ID-XPath 2.4%, size 2%, absolute XPath 0.5%.
  - Mapped onto the blueprint's buckets: "Name-like" signals (visible text, aria-label, alt, name attribute) ≈ 45%; "Role-like" (tag, type) ≈ 19%; "Attributes" (all-attributes, href, id) ≈ 18%; "Context" (neighbour text, location, size) ≈ 16%; "Path" (both XPaths) ≈ 3%.
  - Compared with the blueprint (Role 25 / Name 20 / Attributes 15 / Path 15 / TestID 15 / Context 10), the evidence suggests Name is underweighted, Path is heavily overweighted, and Context may deserve more.
  - Caveat: Similo's "Name" is the HTML `name` attribute, not the ARIA accessible name. The accessible name aggregates aria-labelledby, aria-label, `<label>`, alt and text content, i.e., several Similo properties at once. Mapping between the two is approximate.
- **TestID is untested.** None of the academic benchmarks include `data-testid`, because they use public production homepages. The blueprint's 15% TestID weight therefore has no empirical support either way. Test IDs are developer-controlled contracts. If one exists and matches uniquely, the original locator probably didn't break, so test-id matching may be better used as a hard short-circuit (or veto when mismatched) than as a linear term. This is an inference, not a finding.
- **Calibrate, don't hand-pick.** The literature repeatedly shows hand-picked weights are suboptimal and that optimised weights transfer across time windows within the same corpus. The weights should be learned parameters, fitted on a labelled benchmark with temporal or app-level cross-validation (GA as in Kluge & Stocco, or e.g. logistic regression / learning-to-rank over per-attribute similarity features), and re-fitted per application when history is available, as SIDEREAL does with fragility statistics.
- Weights also depend on the similarity function chosen per attribute (e.g., Levenshtein vs Jaccard for tag), so function choice and weight should be tuned jointly.

### Gaps
- The full original Similo++ / VON Similo++ / HybridSimilo weight tables could not be extracted cleanly. One configuration column is reproduced above with a garbling caveat.
- No study found reports per-attribute stability for ARIA role, accessible name, or `data-testid` across releases.
- The COLOR paper's per-attribute stability percentages (the basis for Similo's weights) were not retrieved; the full text is paywalled.

---

## Q3. How do these methods handle ambiguity, and what false-repair / wrong-element rates are reported?

### Takeaway
Most published matchers always return the arg-max candidate and report only "located vs not located". Wrong-element ("mismatch") rates are rarely reported separately. Where they are, they are large for weak methods (WATER: 54% mismatch vs 3.5% no-match on synthetic mutations) and non-trivial for strong ones (Erratum: 9% mismatch). The literature explicitly prefers abstaining ("no-match") over a wrong match, but gives almost no guidance on calibrated thresholds or top-1/top-2 margins. LLM-driven repair loops add a new false-repair class: false passes through assertion weakening or test deletion.

### Cited Findings
- **Similo:** "Without a threshold, the Similo approach will return a matching but incorrect web element even if the target web element is not yet present". This interacts with synchronisation: partially loaded pages lead to wrong matches. The proposed mitigation is a minimum-similarity threshold with re-tries. "Defining a suitable value for the threshold is non-trivial": too high rejects valid matches, too low accepts incorrect ones — [arXiv 2208.00677 §6](https://arxiv.org/pdf/2208.00677)
- **Kluge & Stocco:**
  - Similo "always returns some element", so a wrong pick may surface only later in the test. Example: Zoom.us "Sign Up Free" was misidentified as "Join".
  - Error causes: altered tags or text, visual placement outweighing text, and icon-only elements with no text or DOM identifiers.
  - VON Similo produces more false positives. Its "M2" classification metric looked strong (about 94%), but with about 800 candidates the chance of picking the exact target is effectively zero, and it can pick any element inside an overlap group.
  - The library issues configurable warnings for low-score matches.
  - The M2 classification thresholds used were 0.28 (Similo) and 0.4 (VON Similo) — [arXiv 2505.16424](https://arxiv.org/html/2505.16424)
- **Erratum vs WATER on synthetic mutations (known ground truth):** correct / mismatch / no-match was 87.0 / 9.0 / 4.0% for Erratum and 42.1 / 54.4 / 3.5% for WATER. The authors state that no-match is preferable because it alerts the developer. Above 20% of nodes mutated, error rates are about 20% (Erratum) vs 67% (WATER). No numeric no-match threshold is given — [arXiv 2106.04916](https://ar5iv.labs.arxiv.org/html/2106.04916)
- **VISTA "mis-selection" class:** The old DOM locator still resolves but selects the wrong element. WATER detected 0% of these; VISTA detected and repaired about 80% by visually validating every DOM locator. In the "Removed" class (target truly deleted), both tools failed 7 times because "the crawler retrieved a wrong element" — [VISTA paper](https://tsigalko18.github.io/assets/pdf/2018-Stocco-FSE18.pdf)
- **VISTA's single-result post-processing:** It discards template matches outside the key-point region and applies non-maxima suppression so that "only the closest match is returned" — [VISTA paper](https://tsigalko18.github.io/assets/pdf/2018-Stocco-FSE18.pdf)
- **Healenium:** It filters candidates below `score-cap` (default 0.6) and tries only the top `recovery-tries` (default 1). It logs up to 10 healing candidates. There is no margin-over-second-best check in the code inspected — [HealingService.java](https://github.com/healenium/healenium-web/blob/master/src/main/java/com/epam/healenium/service/HealingService.java); [application.conf](https://github.com/healenium/healenium-web/blob/master/src/main/resources/application.conf); [PathFinder.java mirror](https://github.com/rudyh326/Healenium-TreeComparing)
- **LLM re-ranking:**
  - In LLM VON Similo, the LLM lost 10 elements that VON Similo had right; the paper did not analyse these wrong picks or hallucinations — [arXiv 2310.02046](https://arxiv.org/html/2310.02046v1)
  - Xu et al. use explanation-consistency as a validity check. Consistency correlates with correctness (point-biserial 0.49–0.84). They report at least one case of a correct match with a semantically wrong repaired statement (an empty string replaced by "Test") — [arXiv 2312.05778v3](https://arxiv.org/html/2312.05778v3)
- **Autonomous LLM repair loops:** assertion weakening and test deletion produced "superficial convergence" (70% naïve vs 50% semantically strict), and 12% of reports contained hallucinated APIs or selectors — [arXiv 2605.01471](https://arxiv.org/abs/2605.01471)
- **Playwright strictness:** "all operations on locators that imply some target DOM element will throw an exception if more than one element matches" — [playwright.dev/docs/locators](https://playwright.dev/docs/locators)
- **Practitioner guidance** (blogs, not peer-reviewed): require the healed locator to resolve to exactly one element, abstain when ambiguous, and treat false-heal rate as the critical metric, testing on hard negatives such as "Save draft" vs "Save and publish" — [qaskills.sh guide](https://qaskills.sh/blog/playwright-healer-agent-self-healing-2026)

### Inferences
- The blueprint's uniqueness and margin checks go beyond what the academic tools do; none of the published matchers uses a top-1 vs top-2 margin. Margins are a standard confidence signal in ranking, but their value here is unvalidated, so the margin threshold must be calibrated on a benchmark, not assumed.
- "Located" accuracy hides false repairs. An engine should report three outcomes separately — correct heal, wrong heal (mismatch) and abstain (no-match) — and optimise for a low wrong-heal rate at acceptable coverage, i.e., a precision-coverage (risk-coverage) curve over the threshold.
- Hard constraints are justified by the documented error types. A role/type-compatibility constraint would block cross-type mismatches such as text field → link; for same-type confusions like "Sign Up Free" vs "Join" (both buttons), name similarity has to carry the decision. Other candidates: an actionability constraint (visible, enabled) and a constraint against healing to an element that another live locator in the same test already owns.
- Parent/child equivalence (Similo's M1, VON overlap groups) is acceptable for click actions but not for `fill`, `check` or assertions on text or attributes. The tolerance should depend on the action type.
- A removed-target negative-control set is essential. Both VISTA and WATER produced wrong elements in "Removed" cases, so measuring false-heal rate requires cases where the correct answer is "abstain".

### Gaps
- No paper found reports calibrated probability-of-correctness or reliability diagrams for locator-repair scores, or evaluates top-1/top-2 margin rules.
- No paper reports wrong-heal rates for Healenium, Playwright's healer agent, or commercial self-healing tools.
- Similo/Similo++ papers report "not located" counts but do not separate wrong-element picks from no-candidate cases in their main tables (Similo always returns a candidate unless thresholded).

---

## Q4. Which benchmarks and evaluation methodologies exist, is there a public Playwright benchmark, and how should an independent mutation benchmark be designed?

### Takeaway
There are two main benchmark styles. Real version pairs (Wayback snapshots of top websites, release histories of open-source apps, or mined test-fix commits) are realistic but need costly manual ground truth. Synthetic DOM mutation gives exact ground truth at scale. ReproBreak (ASE 2026) is the first public, executable dataset of locator breaks for Playwright and Cypress, with 449 reproduced breaks from 4 projects including microsoft/playwright, but it provides test-pass oracles rather than element-identity ground truth. A mutation "demo website" benchmark should combine the Erratum mutation-operator design with Similo-style real-change pairs, include hard negatives and removed-target controls, and use a hidden ground-truth attribute.

### Cited Findings
- **Similo-family benchmarks (homepage-only, Internet Archive):**
  - Similo: 40–48 Alexa-top sites; 598/801/809 element pairs depending on version; versions 12–60 months apart. Targets were manually selected interactable or assertion elements on homepages; the oracle is the absolute XPath of the target in the new version.
  - VON Similo: 441 pairs (Kluge & Stocco's count).
  - LLM VON Similo: 803–804 pairs.
  - Extended (Kluge & Stocco): 10,376 pairs, 30 sites, 16 versions at 4-month gaps; mapping took about 3 person-months.
  - Threats noted by the authors: homepages only (no forms or tables), Wayback snapshots that are static and possibly incomplete, and manual selection — [arXiv 2208.00677](https://arxiv.org/pdf/2208.00677); [arXiv 2505.16424](https://arxiv.org/html/2505.16424)
- **Metric design (Kluge & Stocco)** — [arXiv 2505.16424](https://arxiv.org/html/2505.16424)
  - M1: target or its direct parent/child.
  - M2: threshold classification.
  - M3: the located element's visual/textual overlap contains the target.
  - M4: exact match.
  - M5: exact match restricted to elements with broken ID, XPath or ID-XPath locators.
  - M6: a fitness score weighted by change category (none, minor, major).
  - The paper recommends separating results on elements whose locators actually broke from the easy "unchanged" majority (5,671 of 10,376 pairs kept the same locators).
- **VISTA benchmark:** 4 open-source PHP apps (AddressBook, Claroline, Collabtive, PPMA) with 86 releases and 733 breakages, produced by running each test suite on the next release and repairing manually with the same locator construct where possible. A breakage taxonomy (same page, neighbouring page, removed, mis-selection; direct vs propagated) was used for per-class reporting — [VISTA paper](https://tsigalko18.github.io/assets/pdf/2018-Stocco-FSE18.pdf)
- **Xu et al. dataset:** 5 apps (AddressBook, Claroline, Collabtive, MantisBT, MRBS), 62 tests, 139 broken statements, from Imtiaz et al. Two annotators labelled 417 cases, disagreeing on 12. Available in the replication repo — [arXiv 2312.05778v3](https://arxiv.org/html/2312.05778v3)
- **Erratum datasets:**
  - Synthetic mutation: 650 Alexa top-1K URLs; 10 mutants per original DOM; each mutant applies a random number of mutations to random nodes.
    - Structural operators: remove, duplicate, wrap, unwrap, swap.
    - Attribute operators: remove, remove words.
    - Content operators: replace with random text, change letters, remove, remove words.
  - Ground truth is preserved through hidden "signature" attributes that the repair algorithms ignore.
  - Results were reported by mutation type, by DOM size, and by mutation ratio (#mutations/#nodes).
  - Real Wayback set: 64 URLs, 2,314 pairs, with manual labelling of a sample and ±5% confidence intervals — [arXiv 2106.04916](https://ar5iv.labs.arxiv.org/html/2106.04916)
- **ReproBreak (de Moura, Adamietz, Mehboob, Noller; ASE 2026)**
  - Source: built from E2EGit (472 OSS projects with E2E tests). 359 Playwright/Cypress repositories were analysed, and 9,572 locator changes were mined from git diffs (4,186 Playwright). Regexes catch both CSS/XPath (`page.locator`) and semantic APIs (`getByRole`, `getByText`), but not multi-line locator calls.
  - Validation: a change counts as a break if the test passes with the new locator and fails when the old locator is re-inserted in the same commit.
  - Projects: Docker reproduction files were hand-built for the top 4 of 10 projects (6 failed due to documentation or dependency issues): angular-slickgrid (258 breaks), nasa/openmct (48), tryghost/koenig (93), and microsoft/playwright (50). Total 449 breaks and 131 non-breaking changes out of 580 validated.
  - Tooling: `reproduce.py` has `fixed`, `reproduce_break` and `overwrite` modes. Overwrite tests a custom repair.
  - Format: SQLite schema. Data cut-off: April 21, 2026.
  - Availability: [github.com/rub-sq/ReproBreak](https://github.com/rub-sq/ReproBreak); Zenodo DOI 10.5281/zenodo.21171968 — [arXiv 2605.12158](https://arxiv.org/abs/2605.12158)
  - The authors explicitly propose evaluating Similo, VISTA, COLOR and AI agents on it — [arXiv 2605.12158](https://arxiv.org/abs/2605.12158)
- **Weight-tuning protocol:** five-fold temporal cross-validation, separate training and testing subsets, and a note that GA results vary by seed — [arXiv 2505.16424](https://arxiv.org/html/2505.16424)
- **Optimistic protocols to avoid:** Xu et al. counted success if any of 4 LLM runs at temperature 0.8 succeeded — [arXiv 2312.05778v3](https://arxiv.org/html/2312.05778v3). The "Practical Limits" study shows pass-rate metrics inflate success when the repair may modify assertions or delete tests — [arXiv 2605.01471](https://arxiv.org/abs/2605.01471)
- **The single Playwright accessibility-tree healing paper** evaluated one injected stale selector on one public demo site. It shows the rigour gap in practitioner reports — [arXiv 2603.20358](https://arxiv.org/html/2603.20358)

### Inferences
- **ReproBreak is the only public benchmark directly suited to Playwright healing**, especially the 50 microsoft/playwright breaks and the Playwright-based projects. But (a) it covers 4 projects; (b) its oracle is "the test passes", which can't tell a correct element from a lucky wrong element that also lets the test pass; and (c) breaks are developer-fixed, so some may be logical (behaviour) changes rather than pure structural ones. An evaluation on it should add an element-identity oracle, for example by recording the element the developer's fixed locator resolves to and checking the healed locator resolves to the same node.
- **Recommended design for an independent "mutation demo website" benchmark** (inferred from the literature):
  1. Build a realistic multi-page app (forms, tables, lists, modals, navigation menus, icon-only buttons, repeated card components), not just homepages. Every target gets a hidden ground-truth attribute (e.g., `data-gt`) that the healer is forbidden to read, following Erratum's signature-attribute idea.
  2. Generate versions with documented mutation operators at controlled ratios:
     - Erratum's structural, attribute and content operators.
     - Real-world operators seen in the Similo and VISTA error analyses: text and label rewording, tag change (e.g., `a`→`button`), class or CSS-module hash churn, id regeneration, element moves within the page, layout shifts (location/size), wrapper insertion, component library swaps, i18n text changes, and ARIA attribute changes.
     - Test-id removal or renaming.
  3. Include hard negatives: near-duplicate siblings (several "Edit" buttons per table row, "Save draft" vs "Save and publish"), and lists where order changes.
  4. Include removed-target controls (the correct answer is "abstain") and "mis-selection" cases where the old locator still resolves to a wrong element.
  5. Report correct / wrong / abstain per operator, per mutation ratio, per DOM size and per action type, plus risk-coverage curves over the acceptance threshold.
  6. Separate easy unchanged-locator cases from truly broken ones, as M5 does, so accuracy isn't inflated.
  7. Tune weights only on training versions and report on held-out versions or held-out apps (temporal cross-validation).
  8. Complement with real version pairs: ReproBreak, the VISTA apps, and the Kluge & Stocco extended benchmark. Synthetic mutations alone over-represent random edits and under-represent coordinated redesigns.
- Use exact-match (M4-like) as the primary metric, with action-equivalence (M1/M3-like) as secondary and only for click-type actions.

### Gaps
- No public benchmark of Playwright `getByRole`/accessible-name-based locators with element-identity ground truth across versions was found.
- No benchmark found includes `data-testid`-instrumented apps with real version histories and identity ground truth.
- The Kluge & Stocco extended benchmark is public via their replication package, but its licence and whether it includes rendered DOM snapshots usable from Playwright were not checked.

---

## Q5. What do Playwright and Testing Library's accessibility-first locator philosophies imply for repair?

### Takeaway
Both frameworks define element identity primarily as role + accessible name, with label, placeholder, text, alt and title next and test IDs last (Testing Library) or as an explicit contract (Playwright). Playwright also enforces uniqueness at action time. For a repair engine, this means the stored fingerprint should centre on computed role and accessible name, and repairs should be emitted as user-facing locators. Uniqueness is a built-in hard constraint. The academic evidence (text, name, type and aria-label weighted highest after optimisation) indirectly supports this, but no study has evaluated role + accessible name as explicit matching features.

### Cited Findings
- **Playwright best practices:** prioritise "user-facing attributes and explicit contracts". "Your DOM can easily change so having your tests depend on your DOM structure can lead to failing tests". The code generator prioritises "role, text and test id locators" — [playwright.dev/docs/best-practices](https://playwright.dev/docs/best-practices)
- **Playwright locators:**
  - Built-in locators: `getByRole`, `getByText`, `getByLabel`, `getByPlaceholder`, `getByAltText`, `getByTitle`, `getByTestId`.
  - `getByRole` "reflects how users and assistive technology perceive the page" and covers implicit HTML roles, ARIA roles, ARIA attributes and accessible names.
  - "CSS and XPath are not recommended as the DOM can often change leading to non resilient tests".
  - `getByTestId` uses `data-testid` by default, configurable via `testIdAttribute`.
  - Strictness: actions throw when more than one element matches — [playwright.dev/docs/locators](https://playwright.dev/docs/locators)
- **`getByRole` name matching:** "By default, matching is case-insensitive and searches for a substring". `exact: true` gives case-sensitive whole-string matching (whitespace still trimmed). `includeHidden` defaults to false, so only elements not hidden per ARIA are matched — [playwright.dev/docs/api/class-page](https://playwright.dev/docs/api/class-page)
- **Testing Library:** "your test should resemble how users interact with your code". Priority order: `getByRole` ("top preference for just about everything") → `getByLabelText` → `getByPlaceholderText` → `getByText` → `getByDisplayValue` → `getByAltText` → `getByTitle` → `getByTestId` (only when you "can't match by role or text", since users can't see test ids) — [testing-library.com/docs/queries/about](https://testing-library.com/docs/queries/about/)
- **Indirect empirical support:**
  - Similo++ puts its highest weights on name, visible text, type and alt; it includes aria-label; class and absolute XPath go to near zero — [arXiv 2505.16424](https://arxiv.org/html/2505.16424)
  - Xu et al. find text the most consistently reliable attribute and argue that XPath prioritisation biases repair — [arXiv 2312.05778v3](https://arxiv.org/html/2312.05778v3)
  - A Tag+Text baseline alone reaches about 82% — [arXiv 2505.16424](https://arxiv.org/html/2505.16424)
- **Limits:** In the Playwright accessibility-tree healing paper, sites with poor ARIA coverage fall back to text selectors, which weakens multi-locale robustness, and Shadow DOM is not handled — [arXiv 2603.20358](https://arxiv.org/html/2603.20358)
- **Icon-only failures:** Elements with no text or DOM identifiers are a top error cause for Similo — [arXiv 2505.16424](https://arxiv.org/html/2505.16424)

### Inferences
- **Identity model.** Store (computed ARIA role, accessible name, accessible description, label association, placeholder, test id, type, href or alt, neighbour or landmark context such as the enclosing form, dialog or region name, bounding box, and a structural path). Treat role as close to a hard constraint and accessible name as the heaviest soft feature.
  - Role changes such as link → button do happen in redesigns; Similo's error analysis lists altered tags. Role should therefore probably be a strong penalty or compatibility class (e.g., button ≈ link for click actions; textbox ≈ searchbox ≈ combobox for fill) rather than an absolute veto.
- **Output form.** Emit the repair as a Playwright user-facing locator (`getByRole(role, { name, exact })`, scoped with `.filter()` or chained by a landmark when needed), and verify it resolves to exactly one element (Playwright strictness). A heal that needs `nth()` is a red flag for ambiguity.
- **Default substring matching** in `getByRole` names can create false uniqueness or false ambiguity (e.g., "Save" matches "Save draft"). Healed locators should prefer `exact: true` or anchored regexes when siblings share prefixes.
- **Accessible-name similarity** must handle i18n and wording changes. That argues for token-based plus edit-distance similarity, with neighbour and landmark context as a disambiguator for repeated components (table-row buttons).
- **Test IDs.** If the original locator used a test id that now fails, the test id was removed or renamed. A matching test id on a candidate is then near-conclusive, while its absence is weak evidence; a hard short-circuit is more natural than a 15% linear weight. This is an inference, untested in the literature.

### Gaps
- No academic study evaluates computed ARIA role or accessible name (per the W3C accname algorithm) as matching features, or compares them with raw DOM attributes for repair.
- No data was found on how often role or accessible name change across real releases relative to id, class or XPath.

---

## Q6. Practical algorithm notes: tree edit distance vs LCS, string similarity, threshold calibration, hard constraints

### Takeaway
Whole-tree matching (tree edit distance, flexible tree matching) is too expensive and brittle for real DOMs of about 1,500 nodes unless heavily approximated (SFTM). The proven practical pattern is per-candidate attribute similarity, with path or structure as a weak feature (Similo++ gives absolute XPath 0.10 of about 18.75 total weight), or path LCS as a cheap pre-filter (Healenium). Normalised Levenshtein dominates for names, text and ids. Jaccard or set overlap works for token-like fields (tag, class, aria-label, neighbour words), and exponential decay works for location. Thresholds are acknowledged as non-trivial and are not calibrated in any paper found.

### Cited Findings
- **Complexity:** tree edit distance is O(n³) worst case; Flexible Tree Matching is O(n⁴) and took over an hour on a 58-node page; average pages have about 1,507 nodes. SFTM addresses this with TF-IDF token labels, similarity propagation and Metropolis sampling — [arXiv 2106.04916](https://ar5iv.labs.arxiv.org/html/2106.04916)
- **Sensitivity of SFTM:** mainly to structural mutations; largely unaffected by content mutations; very low sensitivity to attribute mutations — [arXiv 2106.04916](https://ar5iv.labs.arxiv.org/html/2106.04916)
- **Healenium path LCS:** classic O(m·n) DP LCS between the stored root-to-target path and every root-to-leaf path, with node equality = tag + id. Paths deeper than 5 with an LCS ratio below 0.7 are gated out — [LCSPathDistance.java / HeuristicNodeDistance.java mirror](https://github.com/rudyh326/Healenium-TreeComparing)
- **XPath similarity is a weak signal:**
  - It has the lowest optimised weight in Similo++ (absolute XPath 0.10 with Jaccard; ID-XPath 0.45 with Levenshtein) — [arXiv 2505.16424](https://arxiv.org/html/2505.16424)
  - XPath-edit-distance alone matched only 43/139 in Xu et al. — [arXiv 2312.05778v3](https://arxiv.org/html/2312.05778v3)
  - WATER's XPath weighting (0.9) underperforms in all comparisons — [VISTA](https://tsigalko18.github.io/assets/pdf/2018-Stocco-FSE18.pdf); [Erratum](https://ar5iv.labs.arxiv.org/html/2106.04916)
- **String similarity choices:**
  - Original Similo: normalised Levenshtein for text, links, class and XPaths; case-insensitive equality for tag, id and name; word-overlap ratio for neighbour text — [arXiv 2208.00677](https://arxiv.org/pdf/2208.00677)
  - Similo++: after search over Jaccard, Jaro-Winkler, set similarity and others, Levenshtein was most often selected for visible text, name and id. Jaccard was chosen for tag, aria-label and absolute XPath, a "string set" for neighbour text, and "intersect value" for the attribute map. Jaro-Winkler appears only for tag and class in one configuration. The paper draws no firm general conclusion — [arXiv 2505.16424](https://arxiv.org/html/2505.16424)
  - Healenium: normalised Levenshtein with a hard cut-off (similarity 0 if distance > 30% of length for id and text, > 75% for classes and attributes), and Jaccard-like class overlap — [HeuristicNodeDistance.java mirror](https://github.com/rudyh326/Healenium-TreeComparing)
- **Location and size:** Original Similo used a linear 0–100 px decay on the top-left point and distance on area and shape — [arXiv 2208.00677](https://arxiv.org/pdf/2208.00677). Similo++ adds exponential decay with λ ∈ {0.001, 0.005, 0.01} and Manhattan distance; "medium decay" was chosen in the Extended-tuned configuration — [arXiv 2505.16424](https://arxiv.org/html/2505.16424)
- **Visual thresholds (VISTA):** Lowe ratio 0.8, at least 70% of key-points matched, FNCC δ = 0.99, and non-maxima suppression for a single result — [VISTA](https://tsigalko18.github.io/assets/pdf/2018-Stocco-FSE18.pdf). VON overlap IoU is 0.85 — [arXiv 2301.03863](https://arxiv.org/html/2301.03863)
- **Thresholds in practice:**
  - Similo: "defining a suitable value for the threshold is non-trivial" — [arXiv 2208.00677](https://arxiv.org/pdf/2208.00677)
  - Kluge & Stocco used 0.28 / 0.4 classification thresholds for M2 only — [arXiv 2505.16424](https://arxiv.org/html/2505.16424)
  - Healenium uses a fixed 0.6 default cap on a heuristic, non-probabilistic score — [application.conf](https://github.com/healenium/healenium-web/blob/master/src/main/resources/application.conf)
- **Runtime:** Similo takes about 4 ms per localization; VON Similo about 29 ms; VON Similo + GPT-4 about 1.9 s — [ACM DL](https://dl.acm.org/doi/10.1145/3571855); [arXiv 2310.02046](https://arxiv.org/html/2310.02046v1)
- **Two-stage candidate pruning before expensive scoring or LLM selection** is effective in web-agent grounding (Prune4Web: 25–50× fewer candidates; accuracy 46.8% → 88.28%) — [arXiv 2511.21398](https://arxiv.org/html/2511.21398v1)

### Inferences
- **Path signal:** Use LCS over the ancestor chain only as a cheap pre-filter or weak feature. Define node equality more richly than Healenium's tag+id (e.g., tag + role + landmark name), because modern SPAs often lack ids and use hashed classes. Full tree edit distance is not justified by evidence or cost; if global structure matters, an SFTM-like neighbourhood propagation is the researched alternative.
- **Text and name similarity:** Combine normalised Levenshtein (good for typos and small edits, and the most often selected function) with a token-set measure (Jaccard or overlap on lower-cased, normalised words) to handle reordering and added words ("Sign in" → "Sign in to your account"). Jaro-Winkler's prefix bias suits short identifiers more than labels. The choice should be tuned per attribute on the benchmark rather than fixed a priori.
- **Score semantics:** Make S comparable across pages. Normalise each feature to [0, 1], handle missing attributes explicitly, and re-normalise over the attributes present on both elements. Healenium awards full points when both lack classes or attributes, which inflates scores of sparse elements; this should be avoided or made explicit.
- **Calibration:** On a labelled benchmark, fit the weights, then map the raw score and the top-1/top-2 margin to an empirical probability of correctness (e.g., isotonic or Platt scaling). Pick the acceptance threshold from a target wrong-heal rate (e.g., ≤1% on held-out data), and report coverage at that operating point.
- **Hard constraints** supported by documented failure modes (VISTA mis-selection and removed cases; Similo's "always returns something" and synchronisation issue; Zoom mis-ID) — before scoring:
  - role or action compatibility;
  - visible and enabled (actionable);
  - strict uniqueness of the emitted locator;
  - no conflict with other known element fingerprints on the page;
  - page or URL context match;
  - abstain when the page may not have finished loading (a re-try before healing, as Similo suggests).
- **LLM tier:** If used, restrict the LLM to choosing among the deterministic top-k (never free-form selector generation), require a structured rationale, and check rationale consistency against actual attributes (Xu et al.). Never allow the repair to change assertions or delete steps ("Practical Limits" findings).

### Gaps
- No head-to-head study isolates string-similarity functions (Levenshtein vs Jaro-Winkler vs token Jaccard vs embeddings) for accessible names specifically.
- No paper evaluates calibration of locator-repair scores or margin-based abstention.
- No comparison of LCS-path pre-filtering (Healenium) against attribute-only ranking (Similo) on a common benchmark was found.
