# Demo web shop: registration page, dry run only

data: setup/demowebshop.data.mjs

Run with --dry: Setup finds every field and button and builds its locator, but types and clicks nothing.

## D03 Registration form (dry run)
- open https://demowebshop.tricentis.com/register
- check "Male"
- fill "First name" with "{{user.firstName}}"
- fill "Last name" with "{{user.lastName}}"
- fill "Email" with "{{unique.email}}"
- fill "Password" with "{{user.password}}"
- fill "Confirm password" with "{{user.password}}"
- click button "Register"
