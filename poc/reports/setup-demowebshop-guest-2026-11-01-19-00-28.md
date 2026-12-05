# Setup report (2026-11-01-19-00-28)

Plan: `setup/demowebshop-guest.md` · Generated tests: `tests/demowebshop/`

**0 of 1 journey(s) became tests.** 0 elements are in element memory.

## Journeys and gates

| Journey | Every step worked in the browser | Has real checks and ends with one | No position-based locators | Dangerous clicks only where approved | Compiles | Stability screen (5 runs) | Result |
|---|---|---|---|---|---|---|---|
| D02 Guest: buy a gift card with a purchase order, and review the order | ❌ nothing matches "I agree"; needs the AI step or a person | — | — | — | — | — | rejected |

## D02 Guest: buy a gift card with a purchase order, and review the order: step by step

| # | Plan step | Found | Locator | Grade | Note |
|---|---|---|---|---|---|
| 1 | open https://demowebshop.tricentis.com/ | ✅ | — | — |  |
| 2 | click "Add to cart" in "$25 Virtual Gift Card" | ✅ button "Add to cart" | `locator('div.item-box').filter({ has: page.getByRole('heading', { name: '$25 Virtual Gift Card', exact: true }) }).getByRole('button', { name: 'Add to cart', exact: true })` | strong |  |
| 3 | fill "Recipient's Name" with "{{recipient.name}}" if empty | ✅ textbox "Recipient's Name:" | `getByRole('textbox', { name: 'Recipient\'s Name:', exact: true })` | strong | was empty, so filled |
| 4 | fill "Recipient's Email" with "{{recipient.email}}" if empty | ✅ textbox "Recipient's Email:" | `getByRole('textbox', { name: 'Recipient\'s Email:', exact: true })` | strong | was empty, so filled |
| 5 | fill "Your Name" with "{{guest.firstName}}" if empty | ✅ textbox "Your Name:" | `getByRole('textbox', { name: 'Your Name:', exact: true })` | strong | was empty, so filled |
| 6 | fill "Your Email" with "{{guest.email}}" if empty | ✅ textbox "Your Email:" | `getByRole('textbox', { name: 'Your Email:', exact: true })` | strong | was empty, so filled |
| 7 | click button "Add to cart" in "$25 Virtual Gift Card" | ✅ button "Add to cart" | `locator('#add-to-cart-button-2')` | medium |  |
| 8 | expect "The product has been added to your shopping cart" is visible | ✅ generic "The product has been added to your shopping cart" | `getByText('The product has been added to your shopping cart', { exact: true })` | medium |  |
| 9 | click "Shopping cart" | ✅ link "Shopping cart" | `getByRole('link', { name: 'Shopping cart', exact: true })` | strong |  |
| 10 | select one or all items in the shopping cart | ❓ needs a person | — | — | skipped |
| 11 | check "I agree" | ❌ | — | — | nothing matches "I agree"; needs the AI step or a person |
| 12 | click button "Checkout" | — | — | — | not reached |
| 13 | click button "Checkout as Guest" | — | — | — | not reached |
| 14 | fill "First name" with "{{guest.firstName}}" | — | — | — | not reached |
| 15 | fill "Last name" with "{{guest.lastName}}" | — | — | — | not reached |
| 16 | fill "Email" with "{{guest.email}}" | — | — | — | not reached |
| 17 | fill "City" with "{{address.city}}" | — | — | — | not reached |
| 18 | fill "Address 1" with "{{address.address1}}" | — | — | — | not reached |
| 19 | fill "Address 2" with "{{address.address2}}" | — | — | — | not reached |
| 20 | fill "Zip / postal code" with "{{address.zip}}" | — | — | — | not reached |
| 21 | fill "Phone number" with "{{address.phone}}" | — | — | — | not reached |
| 22 | fill "Fax number" with "{{address.fax}}" | — | — | — | not reached |
| 23 | click button "Continue" | — | — | — | not reached |
| 24 | check "Purchase Order" | — | — | — | not reached |
| 25 | click button "Continue" | — | — | — | not reached |
| 26 | fill "PO Number" with "{{order.po}}" | — | — | — | not reached |
| 27 | click button "Continue" | — | — | — | not reached |
| 28 | expect page contains "Purchase Order" | — | — | — | not reached |
| 29 | expect page contains "$25 Virtual Gift Card" | — | — | — | not reached |
| 30 | expect page contains "Berlin" | — | — | — | not reached |
| 31 | expect page contains "Teststrasse 1" | — | — | — | not reached |
