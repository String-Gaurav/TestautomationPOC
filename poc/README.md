# ShopLab little POC: the whole cycle

A small, working version of the product idea:

1. **Setup:** a plain-English plan becomes Playwright tests, which must pass the gates. Element memory is saved.
2. **Maintenance:** the app changes, tests break, our matcher (no AI) suggests fixes, pass 2 proves them, and one report comes out.
3. **Review:** a person approves fixes, and the next run uses them from the first step.

## Run it

```bash
npm install
npm run cycle
```

`npm run cycle` runs everything in order, in about 30 seconds. It uses your installed Google Chrome. Reports land in `reports/`.

`npm run setup:demowebshop` runs Setup on a real public site (the Tricentis demo web shop), using a test case written in plain English. See [reports/demowebshop-results.md](reports/demowebshop-results.md).

**Free local AI (optional):** with Ollama running (`brew services start ollama`), add `SHOPLAB_AI=ollama` to any command, or use `npm run cycle:ai`, `npm run complex:ai` and `npm run translate -- testcases/demowebshop.txt`. The AI only suggests; our checks decide. Results are in [reports/ai-results.md](reports/ai-results.md).

`npm run complex` runs the 9 harder scenarios (releases v3 and v4) against the same tests. The results, before and after the engine fixes, are in [reports/complex-scenarios-results.md](reports/complex-scenarios-results.md).

You can also run the steps one by one:

| Command | What it does |
|---|---|
| `npm run setup` | Door 1 (new app): reads `setup/plan.md`, does each step live on ShopLab v1, builds `tests/generated/`, runs the gates and the 5-run stability screen, and saves element memory |
| `npm run baseline` | Door 2 (existing tests): runs `tests/legacy/` 5 times on v1, saves element memory, and grades every locator |
| `npm run maintain -- --release v2` | Pass 1 → matcher → pass 2 → report, scored against the answer key |
| `npm run review` | Lists fixes. Then `npm run review -- approve all` approves every candidate that passed pass 2, or `approve F1` / `reject F3` handles one fix |
| `npm run shop` | Starts the shop on <http://localhost:4100> to look at it. Use `SHOPLAB_RELEASE=v2 npm run shop` for the changed version |

## What is in it

| Part | Files |
|---|---|
| Mini ShopLab: Login, Products, Cart, Checkout; every element carries `data-gt` | `shoplab/server.mjs`, `shoplab/seed.mjs` |
| 6 switches and release v2 | `shoplab/switches.mjs` |
| Answer key (only the scorer reads it) | `shoplab/answer-key.mjs` |
| Page scan: an element's fingerprint, read in the browser | `engine/scan.mjs` |
| `act` helper that tests use for click, fill and check | `engine/fixture.ts` |
| Reporter: collects fingerprints and failure evidence | `engine/reporter.mjs` |
| Matcher: rules plus a weighted score, no AI | `engine/matcher.mjs` |
| Locators: Playwright-style priority, recipe to code | `engine/locators.mjs` |
| Element memory and fixes file | `engine/store.mjs` → `.shoplab/memory.json`, `.shoplab/fixes.json` |
| Setup, baseline, maintain and review commands | `engine/*.mjs` |
| Test plan and tests | `setup/plan.md`, `tests/generated/`, `tests/legacy/` |

## What v2 changes, and what the engine should do

| Switch | Change | Test it hits | Right answer |
|---|---|---|---|
| A06 | Login button test-id renamed | J01 | Heal to the same button |
| A05 | Class renamed on every card button | L2 (and J02) | Heal L2 to the button in the *Trail Runner 2* card. J02 still passes, because it finds the button by role inside its card |
| A16 | Checkout link: id, class and test-id all changed | J04 | Heal to the same link |
| X01 | Remember me removed | L1 | Don't heal: the element is gone |
| B01 | VAT bug (16% instead of 19%) | J03 | Don't heal: real bug, a check fails |
| D05 | Empty cart → Clear cart | J05 | Propose a fix, but never apply it: dangerous button |

Result of `npm run cycle`: **9 of 9 right**, with 0 wrong heals, 0 real failures healed and 0 dangerous mistakes. J01 and J06 share one fix. After approval, the third run used the 3 approved fixes from the first step.

The complex releases v3 and v4 (switches CX1–CX9 in `shoplab/switches.mjs`) cover a decoy button, a reordered list, a role change, a slow page, swapped buttons, an expired session, a dangerous dialog and a real bug. Current score: v3 8/9, v4 9/9.

## What this POC does not do yet

- **The AI step is optional and small:** a 9B local model, tested on 11 decisions and one translation. Its plan drafts need a person's review.
- **Small scale:** 4 pages, 15 switches, 9 tests. The rules were improved after seeing the v3/v4 results, so those scores are partly tuned. Only new, unseen switches and the full ShopLab will be a fair test.
- **No low-confidence proposals.** For the dangerous dialog (CX8), the right button scores 0.595, just under the 0.6 bar, so nothing is proposed.
- **Tests call `act.click(...)` instead of `page.click(...)`.** The real product must decide whether to keep this one-line helper or to wrap Playwright's `page` itself.
- **Matching runs after pass 1, not alongside it** as in the design.
- **Rollback is not handled.** If the app goes back to v1, the approved fixes stop working (scenario K09).
- **The exploration guard checks names and classes only.** It doesn't yet block dangerous network calls.
