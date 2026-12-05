# Setup report (dry run) (2026-11-01-18-59-17)

Plan: `setup/demowebshop-register-dry.md` · Generated tests: `tests/demowebshop/`

Dry run: every element and locator was found on the page, but nothing was typed or clicked.

## D03 Registration form (dry run): step by step

| # | Plan step | Found | Locator | Grade | Note |
|---|---|---|---|---|---|
| 1 | open https://demowebshop.tricentis.com/register | ✅ | — | — |  |
| 2 | check "Male" | ✅ radio "Male" | `getByRole('radio', { name: 'Male', exact: true })` | strong |  |
| 3 | fill "First name" with "{{user.firstName}}" | ✅ textbox "First name:" | `getByRole('textbox', { name: 'First name:', exact: true })` | strong |  |
| 4 | fill "Last name" with "{{user.lastName}}" | ✅ textbox "Last name:" | `getByRole('textbox', { name: 'Last name:', exact: true })` | strong |  |
| 5 | fill "Email" with "{{unique.email}}" | ✅ textbox "Email:" | `getByRole('textbox', { name: 'Email:', exact: true })` | strong |  |
| 6 | fill "Password" with "{{user.password}}" | ✅ textbox "Password:" | `getByRole('textbox', { name: 'Password:', exact: true })` | strong |  |
| 7 | fill "Confirm password" with "{{user.password}}" | ✅ textbox "Confirm password:" | `getByRole('textbox', { name: 'Confirm password:', exact: true })` | strong |  |
| 8 | click button "Register" | ✅ button "Register" | `getByRole('button', { name: 'Register', exact: true })` | strong |  |
