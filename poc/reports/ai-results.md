# The free local AI in the POC: results (2026-11-01)

**Setup:** Ollama on this Mac, model **qwen3.5:9b**, temperature 0. It's free, there's no API key, and nothing leaves the Mac. It's turned on with `SHOPLAB_AI=ollama` and is off by default.

**The rule:** the AI only *suggests*.
- It picks one element from a numbered list of what's really on the page, or says "none".
- Our program checks every answer: the element exists, it's the only match, its locator works, and the step gives the expected result.
- A dangerous step stays a proposal. An unsure answer goes to a person.
- Every question and answer is written to `ai-log.jsonl`.

## 1. Picking elements in Setup (when simple matching can't)

| Check | Step | What simple matching did | What the AI did | Right? |
|---|---|---|---|---|
| A01 synonym | `click "Sign in"` (the button says "Log in") | nothing matches | picked the **Log in** button | ✅ |
| A02 other words | `click "shopping basket"` | nothing matches | picked the **Cart** link | ✅ |
| A03 nothing fits | `click "Delete my account"` on the login page | nothing matches | said **none** | ✅ |
| A04 truly ambiguous | `click "Add to cart"` with 4 products | 4 matches | said **not sure**, so it goes to a person | ✅ |
| A05 demo shop | `click button "Add to cart"` on the gift card page | 4 matches | picked the **main product's** button | ✅ |
| A06 demo shop | `click "Register"` after filling the form | 2 matches (link and button) | picked the **button** that submits the form | ✅ |
| A07 demo shop | `fill "Gender" with "male"` (Gender is radio buttons) | nothing matches | said **none** | ✅ |

**7 of 7 right.** On the first try, 2 of these failed because of **our** bugs, not the AI:
- **A01:** the AI's answer was right, but it had a line break inside the JSON, so our program couldn't read it. Fixed by reading answers more tolerantly.
- **A02:** the AI picked the right link, but our scan named it "Cart 0" while the browser says "Cart Items in cart", so the locator found nothing. Our check caught it and stopped. Fixed by computing names the way browsers do.

## 2. Second opinion in Maintenance (when our rules hold back)

| Release | Case | Our rules | The AI | Right? |
|---|---|---|---|---|
| v2 | L1: "Remember me" was **removed** | held back | said **none**, so a real failure stayed red | ✅ |
| v3 | J04: link **became a button** | held back (role changed) | picked "Proceed to checkout"; **pass 2 passed** | ✅ |
| v3 | J05: **dangerous** dialog, buttons renamed and swapped | held back (score 0.595, just under 0.6) | picked "Yes, clear everything": a **proposal only**, never applied | ✅ |
| v3 | J01/J06: **decoy** "Log in with passkey" next to "Sign in" | held back (too close) | picked **Sign in**, not the decoy | ✅ |

**4 of 4 right.** Scores with the AI on:

| Release | AI off | AI on |
|---|---|---|
| v2 | 9/9 | 9/9 |
| v3 | 8/9 | **9/9** |
| v4 | 9/9 | 9/9 |

There were 0 wrong heals, 0 real failures healed and 0 dangerous mistakes, with the AI on or off.

## 3. Drafting a plan from your written test case

`npm run translate -- testcases/demowebshop.txt` took **5.6 s** to draft 32 lines:

| | Count |
|---|---|
| Lines in a valid plan form | 28 |
| Lines it couldn't express (marked "not understood" for a person) | 4 |
| Valid-looking lines that are **wrong in meaning** | about 6 |

The wrong-in-meaning lines:
- `fill "Gender" with "male"`: Gender is a radio button, not a text field.
- `expect "Account created successfully"` and `expect "Product has been added to cart"`: **invented** messages. The real ones are "Your registration completed" and "The product has been added to your shopping cart".
- `fill "Password" with "Test@123"`: the password is written into the plan as plain text.
- The fixed email `gaurav123@gmail.com` (it fails on the second run) and no "if empty" for the Recipient lines.
- No Country, which the site requires. The written test case didn't have it either.

**So the draft saves typing, but a person must review it.** Setup's own checks would catch most of these mistakes: an invented message fails its check, and "Gender" finds no text field.

## Speed

About **1 s per question** once the model is loaded; the first question takes up to ~8 s while it loads. Translating the whole test case took 5.6 s.

## Be careful with these numbers

- **The sample is small:** 11 element decisions and one translation, on one small model.
- **The AI was right largely because our scan told it *where* each element is** ("in the 'Empty cart?' dialog", "inside the item 'Simple Computer'", "styled as dangerous"). The context we give it matters as much as the model.
- **A confident wrong pick is still possible.** That's why AI fixes are marked "by AI", tested in pass 2, and **reviewed by a person** before they're used.
