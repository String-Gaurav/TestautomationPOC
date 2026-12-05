# Your test case on the Tricentis demo web shop: what happened (2026-11-01)

**Result:** the journey now runs from the home page to the "Confirm order" page, and the test **passed 5 runs in a row** (about 6 s each). It took 6 Setup runs to get there. Each stop was found and explained by the system itself.

**Generated test:** [tests/demowebshop/d02-…spec.ts](../tests/demowebshop/d02-guest-buy-a-gift-card-with-a-purchase-order-and-review-the-order.spec.ts)

**Plans:**
- [demowebshop.md](../setup/demowebshop.md): full version, with registration
- [demowebshop-guest.md](../setup/demowebshop-guest.md): the version Claude ran
- [demowebshop.data.mjs](../setup/demowebshop.data.mjs): test data

## What Claude ran, and what it did not

| Part | Done? | Why |
|---|---|---|
| Registration page | **Dry run only.** All 8 fields and buttons were found with strong locators; nothing was typed or clicked | Claude may not create accounts or type passwords on a site that isn't your own app. You can run it yourself: `npm run setup:demowebshop:full` |
| Shopping and checkout | **Run live, as a guest**, with fake sample data | No account and no password needed |
| Final "Confirm" button | **Never clicked** | It places the order (dangerous); your test case only asks to *check* the details |

## Your lines, translated into plan steps

| Your test case | Plan step | Result |
|---|---|---|
| goto https://demowebshop.tricentis.com/ | `open https://demowebshop.tricentis.com/` | ✅ |
| click on register button | `click link "Register"` | ✅ found (dry run) |
| Gender – male | `check "Male"` | ✅ found (dry run) |
| first name, last name | `fill "First name" …`, `fill "Last name" …` | ✅ found (dry run). No values were given, so the data file has "Gaurav" and "Test" |
| Email – gaurav123@gmail.com | `fill "Email" with "{{unique.email}}"` | ✅ found (dry run). ⚠️ Changed: a fixed email works once, then registration fails with "already exists". It may also belong to a real person |
| Password / Confirm – Test@123 | `fill "Password" with "{{user.password}}"` | ✅ found (dry run). The password lives in the data file, not in the test code |
| verify account is created | `expect "Your registration completed" is visible` | ⏸ needs the live registration |
| click on continue button | `click button "Continue"` | ⏸ needs the live registration |
| Add any item to cart | `click "Add to cart" in "$25 Virtual Gift Card"` | ✅ The next steps (Recipient's Name and Email) only exist on gift cards, so a gift card was chosen |
| Add Recipient's Name / Email if missing | `fill "Recipient's Name" with … if empty` | ✅ was empty, so filled |
| *(guest only)* | `fill "Your Name"`, `fill "Your Email" … if empty` | ✅ a logged-in user has these filled already |
| click again on add to cart | `click button "Add to cart" in "$25 Virtual Gift Card"` | ✅ after adding a clue (see run 1) |
| verify the product was added | `expect "The product has been added to your shopping cart" is visible` | ✅ |
| select one or all items in shopping cart | `? select one or all items…` | ❓ **Needs a person.** The only checkbox on each cart row is "Remove", and ticking it would remove the item. Skipped |
| click on I agree checkbox | `check "I agree"` | ✅ found by the text next to it (see run 2) |
| click on checkout | `click button "Checkout"` (+ `click button "Checkout as Guest"`) | ✅ |
| address details (City, Address 1, Address 2, Zip, Phone, Fax) | `fill "City" …` and so on | ✅, plus **Country**, which the test case missed (see run 3) |
| click on purchase order radio button | `check "Purchase Order" (approved)` | ✅ see run 5 |
| continue, PO Number, continue | `click button "Continue"`, `fill "PO Number" …` | ✅ |
| check Confirm order details, and "all other details" | `expect page contains "Purchase Order"`, "$25 Virtual Gift Card", "Berlin", "Teststrasse 1" | ✅, but see "Weak checks" below |

## The 6 Setup runs: where it stopped, and why

| Run | Stopped at | The system said | Cause | Fix |
|---|---|---|---|---|
| 1 | 2nd "Add to cart" | "4 elements match 'Add to cart'; needs the AI step or a person" | The product page also lists 3 "also bought" products, each with its own Add to cart | **Plan clue:** `in "$25 Virtual Gift Card"`. **Engine rule:** "in X" now excludes buttons that sit inside another product's box |
| 2 | "I agree" | "nothing matches 'I agree'" | **Site problem:** the checkbox has no label; the words are loose text next to it | **Engine:** find a field with no label by the text next to it, and flag it as an accessibility gap |
| 3 | "Purchase Order" | "the page says: **Country is required.**" | **The test case** missed a required field | **Plan:** add `select "Country" option "Germany"` |
| 4 | "Purchase Order" | "nothing matches 'Purchase Order'" | **Our bug:** each payment option has 2 labels (logo + text), and the scan read only the first | **Engine:** read all labels, like browsers do |
| 5 | "Purchase Order" | "blocked a dangerous check on Purchase Order" | **Our safety rule:** "purchase" is a danger word | **Plan:** `(approved)`, since your test case asks for this step |
| 6 | — | ✅ all steps worked; 5/5 stability runs passed | | |

Before run 1, the first read-only scan had already found two more **bugs in our engine**:
- Buttons built as `<input type="button" value="…">` had no name (the scan didn't read `value`).
- Product boxes weren't recognised as cards (only ShopLab's `<article>` cards were).

**All 4 engine fixes are general, not specific to this site.** ShopLab still scores the same afterwards: v2 9/9, v3 8/9, v4 9/9.

## What the system found about the website itself

| Finding | Why it matters |
|---|---|
| The "I agree" checkbox has no label | Screen readers announce just "checkbox"; tests must use a weaker id locator (`#termsofservice`) |
| Cart row checkboxes have no label (they mean "Remove") | Unclear to users and to tests |
| Each payment option's name is doubled ("Purchase Order Purchase Order") | The logo label and the text label both say it; the locator looks odd but works |
| 4 identical "Add to cart" buttons on one product page | Needs a clue every time; a test-id would fix it |
| The main Add to cart button has only an id with the product number (`#add-to-cart-button-2`) | Graded "medium": it breaks if the product id changes |

## Weak checks: be careful

`expect page contains "Purchase Order"` checks the **whole page**, including hidden earlier checkout steps that also contain "Purchase Order". So it could pass even if the Confirm page were wrong. This is the research's "weak checks" warning showing up for real. **Next step:** checks scoped to the Confirm order section ("the Confirm order box shows …").

## Run it yourself

```bash
npm run setup:demowebshop          # guest version (what Claude ran)
npm run setup:demowebshop:dry      # registration page, find only, nothing typed
npm run setup:demowebshop:full     # full version with registration; creates a real account on the demo site
```
