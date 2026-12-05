# Translation report: testcases/demowebshop.txt (2026-11-01-19-28-16)

Model: qwen3.5:9b (local) · Time: 5.6 s · Draft: `setup/demowebshop.ai-draft.md`

**32 lines drafted: 28 valid steps, 0 open questions, 4 not understood.**

| # | AI wrote | Plan language |
|---|---|---|
| 1 | `open https://demowebshop.tricentis.com/` | ✅ open |
| 2 | `click "Register"` | ✅ click |
| 3 | `fill "Gender" with "male"` | ✅ fill |
| 4 | `fill "First name" with "John"` | ✅ fill |
| 5 | `fill "Last name" with "Doe"` | ✅ fill |
| 6 | `fill "Email" with "gaurav123@gmail.com"` | ✅ fill |
| 7 | `fill "Password" with "Test@123"` | ✅ fill |
| 8 | `fill "Confirm password" with "Test@123"` | ✅ fill |
| 9 | `click "Register"` | ✅ click |
| 10 | `expect "Account created successfully" is visible` | ✅ expect-visible |
| 11 | `click "Continue"` | ✅ click |
| 12 | `open product page for any item` | ❌ not understood |
| 13 | `click "Add to cart"` | ✅ click |
| 14 | `fill "Recipient's Name" with "John Doe"` | ✅ fill |
| 15 | `fill "Recipient's Email" with "gaurav123@gmail.com"` | ✅ fill |
| 16 | `click "Add to cart"` | ✅ click |
| 17 | `expect "Product has been added to cart" is visible` | ✅ expect-visible |
| 18 | `select item in shopping cart` | ❌ not understood |
| 19 | `check "I agree"` | ✅ check |
| 20 | `click "Checkout"` | ✅ click |
| 21 | `fill "City" with "New York"` | ✅ fill |
| 22 | `fill "Address 1" with "123 Main St"` | ✅ fill |
| 23 | `fill "Address 2" with "Apt 4B"` | ✅ fill |
| 24 | `fill "Zip / postal code" with "10001"` | ✅ fill |
| 25 | `fill "Phone number" with "555-1234"` | ✅ fill |
| 26 | `fill "Fax number" with "555-9876"` | ✅ fill |
| 27 | `select "Purchase order" radio button` | ❌ not understood |
| 28 | `click "Continue"` | ✅ click |
| 29 | `fill "PO Number" with "PO12345"` | ✅ fill |
| 30 | `click "Continue"` | ✅ click |
| 31 | `expect "Confirm order details" is visible` | ✅ expect-visible |
| 32 | `check all other details in the page` | ❌ not understood |
