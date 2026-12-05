# Setup report (dry run) (2026-11-01-19-33-01)

Plan: `setup/ai-check-shoplab-dry.md` · Generated tests: `tests/generated/`

Dry run: every element and locator was found on the page, but nothing was typed or clicked.

## A01 Synonym: step by step

| # | Plan step | Found | Locator | Grade | Note |
|---|---|---|---|---|---|
| 1 | open /login | ✅ | — | — |  |
| 2 | click "Sign in" | ✅ button "Log in" | `getByTestId('login-submit')` | strong | 🤖 picked by the AI (qwen3.5:9b) from 7: "The step 'click Sign in' corresponds to the button labeled 'Log in' which has the test-id 'login-submit', indicating it is the primary submission action for signing in." · please confirm |

## A02 Different words for the same thing: step by step

| # | Plan step | Found | Locator | Grade | Note |
|---|---|---|---|---|---|
| 1 | open /products | ✅ | — | — |  |
| 2 | click "shopping basket" | ✅ link "Cart Items in cart" | `getByRole('link', { name: 'Cart Items in cart', exact: true })` | strong | 🤖 picked by the AI (qwen3.5:9b) from 8: "The step 'click shopping basket' refers to the navigation action of viewing the cart, which corresponds to the link labeled 'Cart Items in cart' that goes to /cart." · please confirm |

## A03 Nothing fits: step by step

| # | Plan step | Found | Locator | Grade | Note |
|---|---|---|---|---|---|
| 1 | open /login | ✅ | — | — |  |
| 2 | click "Delete my account" | ❌ | — | — | nothing matches "Delete my account"; the AI found no match ("The step requires clicking a 'Delete my account' link, but none of the listed elements on this login page correspond to that action."); needs a person |

## A04 Truly ambiguous: step by step

| # | Plan step | Found | Locator | Grade | Note |
|---|---|---|---|---|---|
| 1 | open /products | ✅ | — | — |  |
| 2 | click "Add to cart" | ❌ | — | — | 4 elements match "Add to cart": button "Add to cart", button "Add to cart", button "Add to cart", button "Add to cart"; the AI suggested button "Add to cart" but was not sure ("The step 'click Add to cart' is ambiguous as there are multiple buttons with the same text on the page."); needs a person |
