# Setup report (2026-11-01-19-35-45)

Plan: `setup/demowebshop-guest.md` · Generated tests: `tests/demowebshop/`

**1 of 1 journey(s) became tests.** 23 elements are in element memory.

## Journeys and gates

| Journey | Every step worked in the browser | Has real checks and ends with one | No position-based locators | Dangerous clicks only where approved | Compiles | Stability screen (5 runs) | Result |
|---|---|---|---|---|---|---|---|
| D02 Guest: buy a gift card with a purchase order, and review the order | ✅ | ✅ 5 check(s) | ✅ | ✅ 1 approved dangerous step(s) | ✅ | ✅ 5/5 passed | `d02-guest-buy-a-gift-card-with-a-purchase-order-and-review-the-order.spec.ts` |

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
| 11 | check "I agree" | ✅ checkbox "" | `locator('#termsofservice')` | medium | no label: found by the text next to it ("I agree with the terms of service and I …"); ask developers to add a label |
| 12 | click button "Checkout" | ✅ button "Checkout" | `getByRole('button', { name: 'Checkout', exact: true })` | strong |  |
| 13 | click button "Checkout as Guest" | ✅ button "Checkout as Guest" | `getByRole('button', { name: 'Checkout as Guest', exact: true })` | strong |  |
| 14 | fill "First name" with "{{guest.firstName}}" | ✅ textbox "First name:" | `getByRole('textbox', { name: 'First name:', exact: true })` | strong |  |
| 15 | fill "Last name" with "{{guest.lastName}}" | ✅ textbox "Last name:" | `getByRole('textbox', { name: 'Last name:', exact: true })` | strong |  |
| 16 | fill "Email" with "{{guest.email}}" | ✅ textbox "Email:" | `getByRole('textbox', { name: 'Email:', exact: true })` | strong |  |
| 17 | select "Country" option "Germany" | ✅ combobox "Country:" | `getByRole('combobox', { name: 'Country:', exact: true })` | strong |  |
| 18 | fill "City" with "{{address.city}}" | ✅ textbox "City:" | `getByRole('textbox', { name: 'City:', exact: true })` | strong |  |
| 19 | fill "Address 1" with "{{address.address1}}" | ✅ textbox "Address 1:" | `getByRole('textbox', { name: 'Address 1:', exact: true })` | strong |  |
| 20 | fill "Address 2" with "{{address.address2}}" | ✅ textbox "Address 2:" | `getByRole('textbox', { name: 'Address 2:', exact: true })` | strong |  |
| 21 | fill "Zip / postal code" with "{{address.zip}}" | ✅ textbox "Zip / postal code:" | `getByRole('textbox', { name: 'Zip / postal code:', exact: true })` | strong |  |
| 22 | fill "Phone number" with "{{address.phone}}" | ✅ textbox "Phone number:" | `getByRole('textbox', { name: 'Phone number:', exact: true })` | strong |  |
| 23 | fill "Fax number" with "{{address.fax}}" | ✅ textbox "Fax number:" | `getByRole('textbox', { name: 'Fax number:', exact: true })` | strong |  |
| 24 | click button "Continue" | ✅ button "Continue" | `getByRole('button', { name: 'Continue', exact: true })` | strong |  |
| 25 | check "Purchase Order" (approved) | ✅ radio "Purchase Order Purchase Order" | `getByRole('radio', { name: 'Purchase Order Purchase Order', exact: true })` | strong |  |
| 26 | click button "Continue" | ✅ button "Continue" | `getByRole('button', { name: 'Continue', exact: true })` | strong |  |
| 27 | fill "PO Number" with "{{order.po}}" | ✅ textbox "PO Number" | `getByRole('textbox', { name: 'PO Number', exact: true })` | strong |  |
| 28 | click button "Continue" | ✅ button "Continue" | `getByRole('button', { name: 'Continue', exact: true })` | strong |  |
| 29 | expect page contains "Purchase Order" | ✅ | whole page | — |  |
| 30 | expect page contains "$25 Virtual Gift Card" | ✅ | whole page | — |  |
| 31 | expect page contains "Berlin" | ✅ | whole page | — |  |
| 32 | expect page contains "Teststrasse 1" | ✅ | whole page | — |  |
