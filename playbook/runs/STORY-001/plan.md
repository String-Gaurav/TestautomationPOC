# Test plan: STORY-001

> **Simulated output.** No agent ran; this is sample content so you can try the workflow.

## Story

As a shopper, I want to see the correct total in my cart, including 19% VAT, so that I know what I will pay before checkout.

Acceptance criteria:
1. When I add "Trail Runner 2" (€50.00) to the cart, the cart badge shows 1 and the cart page lists Trail Runner 2 with quantity 1.
2. With 2 × Trail Runner 2 in the cart, the order summary shows Subtotal €100.00, VAT 19% €19.00 and Total €119.00.
3. When I click "Empty cart" and confirm, the cart is empty and the badge shows 0.

Test user: shopper@shoplab.test / shoplab-demo

## Acceptance criteria

- AC-1: Adding a product puts it in the cart and updates the badge.
- AC-2: The cart total includes 19% VAT. (derived)
- AC-3: A wrong password shows an error and keeps the user on Login. (derived)

## Pages and flows

- Login → Products → Cart

## Test data

- User `shopper` from poc/shoplab/seed.mjs
- Products Trail Runner 2 (€50.00)

## Risks

- VAT rounding on totals
- Cart state lives in localStorage

## Open questions

- Should the cart keep items after logout?
