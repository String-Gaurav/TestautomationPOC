# ShopLab test plan

data: shoplab/seed.mjs

Written by a person (in the full product, the AI drafts it and a person approves).
One journey per heading. Every journey must end with a check.

Step forms:
- `open /path`
- `fill "Field" with "value"` (use `{{shopper.email}}` for seed data, so no password lands in test code)
- `click "Button or link"`, optionally `in "Card name"`, and `(approved)` for a dangerous button
- `check "Checkbox"`
- `expect "Thing" is visible`
- `expect "Thing" shows "text"`

## J01 Log in
- open /login
- fill "Email" with "{{shopper.email}}"
- fill "Password" with "{{shopper.password}}"
- click "Log in"
- expect "Account" is visible

## J02 Add a product to the cart
- open /products
- click "Add to cart" in "Trail Runner 2"
- expect "Items in cart" shows "1"

## J03 Cart total
- open /cart?seed=demo
- expect "Order total" shows "€119.00"

## J04 Go to checkout
- open /cart?seed=demo
- click "Proceed to checkout"
- expect "Checkout" is visible

## J06 Wrong password shows an error
- open /login
- fill "Email" with "{{shopper.email}}"
- fill "Password" with "not-the-password"
- click "Log in"
- expect "Wrong email or password" is visible

## J05 Empty the cart
- open /cart?seed=demo
- click "Empty cart" (approved)
- click "Yes, empty cart" (approved)
- expect "Your cart is empty" is visible
