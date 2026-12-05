# Test cases: STORY-001

> **Simulated output.** No agent ran; this is sample content so you can try the workflow.

| ID | AC | Type | Title | Steps | Expected |
|---|---|---|---|---|---|
| TC-001 | AC-1 | positive | Adding a product shows it in the cart | Open Products; Click Add to cart on Trail Runner 2; Open Cart | Cart shows Trail Runner 2 with quantity 1; Cart badge shows 1 |
| TC-002 | AC-2 | positive | Cart total includes 19% VAT | Open Cart with the demo cart | Subtotal €100.00; VAT 19% €19.00; Total €119.00 |
| TC-003 | AC-3 | negative | Wrong password shows an error | Open Login; Enter shopper email and a wrong password; Click Log in | An error message is shown; User stays on Login |
