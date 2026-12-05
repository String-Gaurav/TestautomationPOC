# Setup report (dry run) (2026-11-01-19-28-59)

Plan: `setup/ai-check-demowebshop-dry.md` · Generated tests: `tests/generated/`

Dry run: every element and locator was found on the page, but nothing was typed or clicked.

## A05 Four "Add to cart" buttons: step by step

| # | Plan step | Found | Locator | Grade | Note |
|---|---|---|---|---|---|
| 1 | open https://demowebshop.tricentis.com/25-virtual-gift-card | ✅ | — | — |  |
| 2 | fill "Recipient's Name" with "{{recipient.name}}" | ✅ textbox "Recipient's Name:" | `getByRole('textbox', { name: 'Recipient\'s Name:', exact: true })` | strong |  |
| 3 | fill "Recipient's Email" with "{{recipient.email}}" | ✅ textbox "Recipient's Email:" | `getByRole('textbox', { name: 'Recipient\'s Email:', exact: true })` | strong |  |
| 4 | click button "Add to cart" | ✅ button "Add to cart" | `locator('#add-to-cart-button-2')` | medium | 🤖 picked by the AI (qwen3.5:9b) from 4: "The step refers to adding the specific '$25 Virtual Gift Card' mentioned in the page title and context, which corresponds to element 1." · please confirm |

## A06 "Register" is a link and a button: step by step

| # | Plan step | Found | Locator | Grade | Note |
|---|---|---|---|---|---|
| 1 | open https://demowebshop.tricentis.com/register | ✅ | — | — |  |
| 2 | fill "First name" with "{{user.firstName}}" | ✅ textbox "First name:" | `getByRole('textbox', { name: 'First name:', exact: true })` | strong |  |
| 3 | fill "Last name" with "{{user.lastName}}" | ✅ textbox "Last name:" | `getByRole('textbox', { name: 'Last name:', exact: true })` | strong |  |
| 4 | click "Register" | ✅ button "Register" | `getByRole('button', { name: 'Register', exact: true })` | strong | 🤖 picked by the AI (qwen3.5:9b) from 2: "The step 'click Register' after filling out a registration form refers to the submit button within that form, not the navigation link." · please confirm |

## A07 The AI's own draft: "Gender" as a text field: step by step

| # | Plan step | Found | Locator | Grade | Note |
|---|---|---|---|---|---|
| 1 | open https://demowebshop.tricentis.com/register | ✅ | — | — |  |
| 2 | fill "Gender" with "male" | ❌ | — | — | nothing matches "Gender"; the AI found no match ("The step requires filling a 'Gender' field with 'male', but none of the listed elements correspond to a gender selection input."); needs a person |
