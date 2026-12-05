# Setup report (dry run) (2026-11-01-19-28-48)

Plan: `setup/ai-check-shoplab-dry.md` · Generated tests: `tests/generated/`

Dry run: every element and locator was found on the page, but nothing was typed or clicked.

## A01 Synonym: step by step

| # | Plan step | Found | Locator | Grade | Note |
|---|---|---|---|---|---|
| 1 | open /login | ✅ | — | — |  |
| 2 | click "Sign in" | ❌ | — | — | nothing matches "Sign in"; the AI found no match ("unusable answer: { |

## A02 Different words for the same thing: step by step

| # | Plan step | Found | Locator | Grade | Note |
|---|---|---|---|---|---|
| 1 | open /products | ✅ | — | — |  |
| 2 | click "shopping basket" | ❌ | — | — | locator page.getByRole('link', { name: 'Cart 0', exact: true }) finds 0 elements |

## A03 Nothing fits: step by step

| # | Plan step | Found | Locator | Grade | Note |
|---|---|---|---|---|---|
| 1 | open /login | ✅ | — | — |  |
| 2 | click "Delete my account" | ❌ | — | — | nothing matches "Delete my account"; the AI found no match ("The step requests a 'Delete my account' link which does not exist on the current login page; such an option would typically appear only after logging in or on a dedicated account management page."); needs a person |

## A04 Truly ambiguous: step by step

| # | Plan step | Found | Locator | Grade | Note |
|---|---|---|---|---|---|
| 1 | open /products | ✅ | — | — |  |
| 2 | click "Add to cart" | ❌ | — | — | 4 elements match "Add to cart": button "Add to cart", button "Add to cart", button "Add to cart", button "Add to cart"; the AI found no match ("The step 'click Add to cart' is ambiguous because there are multiple buttons with the same text on the page, and no specific product or context was provided to identify which one to click."); needs a person |
