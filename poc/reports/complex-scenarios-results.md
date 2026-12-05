# Complex scenarios: results (2026-11-01)

We added 9 harder scenarios (CX1–CX9) that the matcher had never seen, in two releases:
- **v3:** decoys, reorders and role changes
- **v4:** a slow page, a session expiry, a real bug and a silent wrong click

They were run in two rounds:
- **Round 1:** the engine exactly as it was.
- **Round 2:** after fixing the gaps round 1 found, using only rules our design already describes. The score thresholds were **not** changed.

## Score

| Release | Round 1 | Round 2 |
|---|---|---|
| v3 (complex A) | 7 / 9 | **8 / 9** |
| v4 (complex B) | 5 / 9 | **9 / 9** |
| v2 (rerun, to check nothing broke) | — | **9 / 9**, also after review |

**In every run:** 0 wrong heals, 0 real failures healed, 0 dangerous mistakes.

## Scenario by scenario

| Switch | What changed | Tests hit | Round 1 | Round 2 |
|---|---|---|---|---|
| CX1 | "Log in" → "Sign in" (id and test-id too), plus a new **decoy** "Log in with passkey" next to it | J01, J06 (second step) | ✅ held back, didn't guess the decoy | ✅ same |
| CX2 | Email field: test-id removed, label → "E-mail address" | J01, J06 (first step) | ✅ healed; one fix shared by both tests | ✅ same |
| CX3 | Product list **reversed** and button class renamed | L2, J02, L3 | ✅ L2 healed to *Trail Runner 2* (now last); J02 passed. ❌ L3 not caught | ✅ L2, J02. ✅ **L3 caught:** "first product is now Day Pack, not Trail Runner 2" |
| CX4 | Checkout **link became a button** (role change) | J04 | ✅ held back | ✅ held back, and says why: "now a button (was a link): needs the AI step or a person" |
| CX5 | **Slow page:** products appear after 3.5 s | J02, L2, L3 | ❌ 3 tests failed wrongly (the engine gave up after 3 s) | ✅ all pass; listed as "slow: 3.8 s" |
| CX6 | "Log in" and "Continue with SSO" **swap places** | L1 | ❌ the test clicked SSO; not caught | ✅ **caught:** "now hits a different element: Log in → Continue with SSO" |
| CX7 | **Session expired:** the cart sends you to Login | J03, J04, J05 | ✅ no heal, but no reason given | ✅ no heal, and says why: "asked for /cart, was sent to /login" |
| CX8 | Dangerous dialog: "Yes, empty cart" → "Yes, clear everything", swapped with the safe button | J05 | ⚠️ no proposal. The top candidate was the **wrong** button; the margin rule stopped it | ⚠️ still no proposal. The new rules leave only the right button, but its score is 0.595, just under the 0.6 bar. Safe, but missed |
| CX9 | **Bug:** a wrong password shows no error | J06 | ✅ stayed red, no heal | ✅ same |

## What we changed between rounds

1. **Normal wait before giving up.** The engine now waits as long as Playwright normally would (5 s), and only notes an element as slow. Before, it failed after 3 s.
2. **Silent check.** Every step that worked is compared with element memory, in passed **and** failed tests. A different list item, or a fingerprint below the same 0.6 bar, is flagged. Flagged steps are never learned into memory.
3. **Page change = environment.** A redirect, or an element that only exists on another page, is reported as an environment problem, not a broken locator.
4. **Same box.** Like "same card", the engine stays in the same dialog, row or form when it still exists.
5. **Danger must match.** A dangerous step only maps to a dangerous element, and a safe step never maps to one. This follows from design scenario D07.

## Be careful with these numbers

- **v3 and v4 are no longer "unseen".** We changed rules after seeing round 1, so round 2 is partly tuned to these cases. Only new scenarios that nobody has looked at yet will show whether the rules really hold.
- **It's still small:** 4 pages, 15 switches, 9 tests.
- **CX8 shows a real open question.** Should a *proposal* that a person must review anyway be shown even when the score is a little under the bar, marked as "low confidence"? Today the engine says nothing.
