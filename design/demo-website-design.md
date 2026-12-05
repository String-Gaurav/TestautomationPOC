# ShopLab: demo website design

Status: design only, nothing is built yet. Date: 2026-10-26.

Companion files:
- [scenario-catalog.md](scenario-catalog.md) lists all 185 scenarios with their answer key, and the release lists.
- [wireframes.svg](wireframes.svg) shows every page and how many scenarios touch each element.

---

## 1. What the site is for

ShopLab is a small fake shop that we control completely. Its only job is to break, on demand, in every way a real web app breaks, and to know the right answer each time. We use it for three things:

1. **Demo the full flow end to end:** pass 1, then our engine, then the optional AI step, then pass 2, then one report.
2. **Score the engine automatically:** right heals, wrong heals, correct "don't heal" decisions and correct failure types, all without anyone judging by eye.
3. **Measure which locator styles survive which changes.** The research found no data on this for Playwright.

It follows the "mutation demo website" design recommended in the research notes ([locator_repair_research.md](../research_notes/Self%20healing%20Playwright%20feasibility%20study/locator_repair_research.md), Q4). That design calls for:
- realistic pages
- documented change types
- hard negatives
- removed-element controls
- a hidden answer attribute
- held-out versions kept for final scoring

**Not goals:** good looks, real payments, real sign-in, accessibility or visual testing, performance testing, hosting. Everything runs on localhost.

---

## 2. Core ideas

### 2.1 One app, many versions

| Term | Meaning |
|---|---|
| **v1** | The normal shop. All tests are written once, against v1. |
| **Switch** | One named change with a catalog ID, for example `A01` "login button id renamed". |
| **Release** | A bundle of switches, for example `v2` has about 45. |

Tests never know which version is running. The demo story:

1. **Run 1 on v1:** all tests pass and the engine saves fingerprints.
2. **Run 2 on v2:** tests break, the engine heals what it can, pass 2 reruns the fixed tests, and one report comes out.
3. **Review:** a person approves or rejects each fix.
4. **Run 3 on v2 with the approved fixes:** all tests pass again.

### 2.2 Every element has a stable key (the answer attribute)

Every element a test can touch has a key such as `login.submit`. The page carries it as a hidden attribute, `data-gt="login.submit"` (gt = ground truth).

- **The key never changes, whatever the switches do.** That is how scoring knows whether a heal points at the right element.
- **A switch that copies an element gives the copy a new key,** for example `cart.checkoutTop`.
- **A switch that removes an element removes its key too.**
- **The engine may not read `data-gt` or anything under `/__lab`.** Leak check (scenario K14): run the same release with `data-gt` stripped out. The engine's decisions must be identical.

### 2.3 Answer key

Each switch in the catalog records:
- what changes, from v1 to switched
- which element keys it touches
- which locator styles it breaks
- the expected engine result
- the right answer, and the known wrong answers (the traps)
- the build phase

### 2.4 How a switch changes the page

- **Small changes go through one helper.** Every keyed element is drawn by a small helper that knows the element's key and the active switches. The helper can:
  - rename or remove an attribute
  - change the text
  - change the tag
  - add or remove a wrapper
  - hide, remove or duplicate the element
- **Bigger changes are their own branches in the page code,** each guarded by its switch ID. Examples:
  - an element moved to another page
  - a new checkout step
  - a portal
  - a native browser dialog
- **Changes happen while React draws the page, never by patching the page afterwards.** This keeps React consistent and every version repeatable.
- **The random mutator comes in phase 3.** It applies the generic change types from the Erratum benchmark (remove, duplicate, wrap, unwrap, swap; remove an attribute or some of its words; replace text, change letters, remove words) to a seeded random set of keyed elements, at 5%, 10% or 20% of them. It writes its own answer key.
  - These **held-out** versions are used only for final scores, never for tuning. That stops us fitting the engine to the cases we wrote by hand.

### 2.5 Choosing what runs

| Way | How | Used for |
|---|---|---|
| Release | `SHOPLAB_RELEASE=v2` when the app starts | Full-flow demo, scoring |
| Single switches | `SHOPLAB_SWITCHES=A01,T01` | Debugging one case |
| One switch per test project | Request header `x-shoplab-switches: A01`, set by a Playwright project's `extraHTTPHeaders`. Each project runs only the tests tagged with the affected journey. | Running every scenario in isolation, in one parallel run |
| Seed | `SHOPLAB_SEED=42` | Repeatable flaky and random behaviour |
| Lab page | `/__lab`, only in demo mode | Flipping switches by hand in a live demo |

Playwright's `webServer` setting starts all three servers with the chosen release.

### 2.6 Data and state

**Seed data is in memory.** It has:
- 48 products in 4 categories (Shoes, Shirts, Bags, Jackets) from 3 brands
- 5 test users and 1 admin
- 30 orders per user
- 1,000 rows in the admin grid

Test users live in the seed file.

**Each browser context gets its own session, with its own cart and orders,** so parallel tests don't affect each other. Switch F04 turns this off on purpose.

**`POST /__lab/reset` restores the seed data.**

### 2.7 Servers

| Port | What | Why it exists |
|---|---|---|
| 4000 | ShopLab app and API | The shop |
| 4001 | "PayBox", a fake payment provider: a card form shown in an iframe, and a wallet popup window | Cross-origin iframe, popup window, payment danger cases |
| 4002 | "ChatNow", a fake chat widget | Third-party iframe, overlays, third-party outages |

### 2.8 Tech

**Stack:**
- React, Vite and TypeScript for the shop
- a small Express API
- one plain web component for shadow DOM

**Built-in framework noise.** Some v1 elements carry the kind of noise real apps have, so the generated-attribute scenarios have something to change:
- CSS-module classes (`Button_primary__x7Hq2`)
- CSS-in-JS classes (`css-1x2y3z`)
- Tailwind utility classes
- Angular-style scoping attributes (`_ngcontent-abc-c12`)
- index ids (`item-0`)

**Bad v1 markup kept on purpose,** because real apps have it:
- a clickable `<span>` with no role (`acct.addr.default`)
- a link styled as a button (`cart.checkout`)
- an icon-only button (`app.cart`)

---

## 3. Site map

```
/                         → redirects to /products
/login                    Login
/register                 Register
/products                 Product list (search, filters, sort, pagination)
/products/:sku            Product detail (variants, quantity, tabs, reviews, related)
/cart                     Cart
/checkout                 4-step wizard: Address → Shipping → Payment → Review
/orders/:id/confirmation  Order confirmation
/account/profile          Profile
/account/orders           Orders table
/account/addresses        Addresses
/account/settings         Settings and the Danger zone
/admin                    Back office: data grid, drag and drop, rich text editor, chart
/help                     FAQ, contact form, chat widget
/deals                    Countdown, A/B banner, carousel, lazy section, infinite feed
/404, /500, /maintenance  System pages
/__lab                    Switch panel (demo mode only, never tested, ignored by the engine)

localhost:4001/card       PayBox card form (shown inside the checkout iframe)
localhost:4001/wallet     PayBox wallet (opens as a popup window)
localhost:4002/widget     ChatNow widget (shown inside an iframe on every page)
```

---

## 4. Pages and elements (v1)

These tables are the **v1 contract**. Tests are written against this markup, and switches are defined as changes to it. Every element also carries `data-gt="<key>"`, which is left out below to keep the tables short. Repeated components (product cards, cart rows, order rows) carry one key, plus an item id such as the product's SKU.

### 4.1 Layout on every page

| Key | Element | v1 markup (the hooks tests can use) |
|---|---|---|
| `app.logo` | Logo | `<a href="/" class="logo" aria-label="ShopLab home"><img alt="ShopLab"></a>` |
| `app.nav.products` | Nav link | `<nav class="main-nav"><a href="/products" class="nav-link">Products</a>` (hover opens the mega menu) |
| `app.nav.deals` | Nav link | `<a href="/deals" class="nav-link">Deals</a>` |
| `app.nav.help` | Nav link | `<a href="/help" class="nav-link">Help</a>` |
| `app.megamenu.shoes` | Mega menu link | `<a class="mega-link" href="/products?cat=shoes">Shoes</a>`, shown while hovering Products |
| `app.search` | Search box | `<input type="search" id="global-search" name="q" placeholder="Search products" aria-label="Search" _ngcontent-abc-c12>` |
| `app.search.suggestion` | Suggestions | `<ul role="listbox" class="suggestions"><li role="option">Trail Runner 2</li>…`, inside the search container |
| `app.cart` | Cart button (icon only) | `<button class="icon-btn cart-btn" aria-label="Cart" data-testid="header-cart"><svg aria-hidden="true">` |
| `app.cartCount` | Cart badge | `<span class="badge" data-testid="cart-count">0</span>`, inside the cart button |
| `app.account` | Account menu | `<button id="account-menu" aria-haspopup="menu">Account</button>`, with menu items Profile, Orders, Settings (`role="menuitem"`) |
| `app.logout` | Log out link | `<a href="/logout" class="header-link">Log out</a>`, visible in the header |
| `app.lang` | Language | `<select id="lang" aria-label="Language">` EN / DE, in the header |
| `app.cookie.accept` | Cookie banner | `<div role="dialog" aria-label="Cookie consent">` with `<button class="btn btn-primary">Accept all</button>` |
| `app.cookie.reject` | Cookie banner | `<button class="btn btn-link">Reject non-essential</button>` |
| `app.toast` | Notification | `<div role="status" class="toast">Added to cart</div>` |
| `app.newsletter.email` | Footer field | `<input type="email" placeholder="Your email" aria-label="Newsletter email">` |
| `app.newsletter.submit` | Footer button | `<button class="btn">Subscribe</button>` |
| `app.hamburger` | Mobile menu | `<button class="hamburger" aria-label="Open menu">`, only below 768 px |

### 4.2 Login `/login`

| Key | Element | v1 markup |
|---|---|---|
| `login.email` | Email | `<label for="email">Email</label><input id="email" name="email" type="email" placeholder="you@example.com" data-testid="login-email">` |
| `login.password` | Password | `<label for="password">Password</label><input id="password" name="password" type="password" data-testid="login-password">` |
| `login.showPassword` | Eye icon | `<button type="button" class="icon-btn" aria-label="Show password">` |
| `login.remember` | Checkbox | `<input type="checkbox" id="remember"><label for="remember">Remember me</label>` |
| `login.submit` | Main button | `<div class="form-actions"><button id="login-btn" class="btn btn-primary btn-lg" data-testid="login-submit" type="submit">Log in</button>` |
| `login.sso` | Second button, right after it | `<button type="button" class="btn btn-secondary" data-testid="login-sso">Continue with SSO</button></div>` |
| `login.forgot` | Link | `<a href="/forgot" class="link">Forgot password?</a>` |
| `login.register` | Link | `<a href="/register">Create account</a>` |
| `login.error` | Error box (always in the page, hidden when empty) | `<div role="alert" class="form-error" data-testid="login-error" hidden>` and, when shown, "Wrong email or password" |

### 4.3 Register `/register`

| Key | Element | v1 markup |
|---|---|---|
| `reg.fullName` | Full name | `<div class="field"><label for="fullName">Full name</label><input id="fullName" name="fullName"></div>` |
| `reg.email` | Email | `<div class="field"><label for="regEmail">Email</label><input id="regEmail" type="email"></div>` |
| `reg.password` | Password | label "Password", `id="regPassword"` |
| `reg.confirm` | Confirm | label "Confirm password", `id="regConfirm"` |
| `reg.country` | Country | native `<select id="country" name="country">` Germany, Austria, Switzerland, … |
| `reg.dob` | Date of birth | `<button class="date-trigger" aria-label="Choose date of birth">` opens a calendar `role="grid"` |
| `reg.dob.day` | Calendar day | `<button class="day" aria-label="March 14, 1990">14</button>` |
| `reg.newsletter` | Radios | `<input type="radio" name="news" id="news-yes">` "Yes, send me offers" / "No thanks" |
| `reg.terms` | Checkbox | `<input type="checkbox" id="terms"><label for="terms">I accept the terms</label>` |
| `reg.submit` | Button | `<button type="submit" class="btn btn-primary" data-testid="register-submit">Create account</button>` |
| `reg.error.email` | Field error | `<p class="field-error" id="regEmail-error" role="alert">Please enter a valid email</p>` |

### 4.4 Product list `/products`

| Key | Element | v1 markup |
|---|---|---|
| `plp.filter.category` | Category checkboxes | `<input type="checkbox" id="cat-shoes" name="category" value="shoes"><label for="cat-shoes">Shoes</label>` (and Shirts, Bags, Jackets) |
| `plp.filter.price` | Price slider (two thumbs) | `<div role="slider" aria-label="Minimum price">` and `<div role="slider" aria-label="Maximum price">` |
| `plp.filter.brand` | Brand multi-select | `<div role="combobox" aria-label="Brand">` |
| `plp.filter.inStock` | Toggle | `<button role="switch" aria-checked="false" id="in-stock">In stock only</button>` |
| `plp.filter.clear` | Button | `<button class="btn btn-link">Clear filters</button>` |
| `plp.sort` | Sort | `<select id="sort" aria-label="Sort by">` options `relevance` "Relevance", `price_asc` "Price: Low to High", `price_desc` "Price: High to Low", `newest` "Newest" |
| `plp.view` | View toggle (icon only) | `<button aria-label="Grid view" aria-pressed="true">`, `<button aria-label="List view">` |
| `plp.count` | Result count | `<p class="result-count" data-testid="result-count">48 products</p>` |
| `plp.card` | Product card (repeated) | `<div class="grid"><article id="item-0" class="product-card" data-testid="product-card" data-sku="TR2">` |
| `plp.card.image` | Card image | `<img alt="Trail Runner 2 shoe">` |
| `plp.card.name` | Card name | `<h3 class="product-name"><a href="/products/TR2">Trail Runner 2</a></h3>` |
| `plp.card.price` | Card price | `<span class="price">€89.00</span>` |
| `plp.card.add` | Card button | `<button class="btn add-to-cart css-1x2y3z">Add to cart</button>` |
| `plp.card.wish` | Card icon button | `<button class="icon-btn wish" aria-label="Add to wishlist">` |
| `plp.page.prev` | Pagination | `<nav aria-label="Pagination"><button>Previous</button>` |
| `plp.page.next` | Pagination | `<button>1</button><button>2</button><button>3</button><button>Next</button></nav>` |
| `plp.empty` | Empty state | `<p class="empty">No products found</p>` |

### 4.5 Product detail `/products/:sku`

| Key | Element | v1 markup |
|---|---|---|
| `pdp.breadcrumb` | Breadcrumb | `<nav aria-label="Breadcrumb">` Home › Shoes › Trail Runner 2 |
| `pdp.title` | Title | `<h1 class="product-title">Trail Runner 2</h1>` |
| `pdp.price` | Price | `<p class="price" data-testid="pdp-price">€89.00</p>` |
| `pdp.stock` | Stock | `<p class="stock">Only 3 left</p>` |
| `pdp.thumb` | Gallery thumbnails | `<button class="thumb" aria-label="Image 2 of 4">` (opens a zoom modal) |
| `pdp.zoom.close` | Zoom close | `<button class="modal-close" aria-label="Close">×</button>` |
| `pdp.size` | Size radios | `<div role="radiogroup" aria-label="Size">` with `<input type="radio" name="size" id="size-m"><label for="size-m">M</label>` (S, M, L, XL) |
| `pdp.color` | Colour swatches (icon only) | `<button class="swatch" aria-label="Black" aria-pressed="false">` (and Blue, Red) |
| `pdp.qty.dec` | Minus | `<button aria-label="Decrease quantity">−</button>` |
| `pdp.qty.input` | Quantity | `<label id="qty-label">Quantity</label><input id="qty" type="number" value="1" aria-labelledby="qty-label">` |
| `pdp.qty.inc` | Plus | `<button aria-label="Increase quantity">+</button>` |
| `pdp.add` | Main button | `<button id="add-to-cart" class="btn btn-primary Button_primary__x7Hq2" data-testid="pdp-add">Add to cart</button>` |
| `pdp.buy` | Second button, right after it | `<button id="buy-now" class="btn btn-secondary" data-testid="pdp-buy">Buy now</button>` |
| `pdp.tab.description` | Tab | `<button role="tab" aria-selected="true">Description</button>` |
| `pdp.tab.specs` | Tab | `<button role="tab">Specifications</button>`, showing `<table class="specs">` |
| `pdp.tab.reviews` | Tab | `<button role="tab">Reviews (12)</button>` |
| `pdp.review.helpful` | Per-review button (repeated) | `<button class="btn-helpful">Helpful (3)</button>` |
| `pdp.review.write` | Button | `<button class="btn btn-secondary">Write a review</button>` (opens a modal) |
| `pdp.review.modal` | Modal | `<div role="dialog" aria-label="Write a review">`, rendered inline after the button |
| `pdp.review.text` | Modal field | `<input id="review-text" aria-label="Your review">` |
| `pdp.review.submit` | Modal button | `<button class="btn btn-primary">Submit review</button>` |
| `pdp.review.close` | Modal close | `<button class="modal-close" aria-label="Close">×</button>` |
| `pdp.related.add` | Related products (repeated cards) | `<section aria-label="Related products">` cards, each with `<button class="btn add-to-cart">Add to cart</button>` (the decoy for B03) |

### 4.6 Cart `/cart`

| Key | Element | v1 markup |
|---|---|---|
| `cart.row` | Item row (repeated) | `<table class="cart"><tr class="cart-row" data-sku="TR2">`, with columns Product, Price, Quantity, Total |
| `cart.row.name` | Item link | `<a href="/products/TR2">Trail Runner 2</a>` |
| `cart.row.qty` | Quantity stepper | as on the product page, `aria-label="Quantity for Trail Runner 2"` |
| `cart.row.total` | Line total | `<td class="line-total">€178.00</td>` |
| `cart.row.remove` | Row button | `<button class="btn-link remove-item">Remove</button>` |
| `cart.row.later` | Row button | `<button class="btn-link">Save for later</button>` |
| `cart.saved.move` | Saved list button (repeated) | `<button class="btn-link">Move to cart</button>` |
| `cart.coupon.input` | Coupon | `<input id="coupon" placeholder="Coupon code" aria-label="Coupon code">` |
| `cart.coupon.apply` | Coupon button | `<button class="btn">Apply</button>` |
| `cart.coupon.message` | Coupon status | `<p role="status" class="coupon-msg">Coupon SAVE10 applied</p>` |
| `cart.summary.heading` | Heading | `<aside class="summary"><h2>Order summary</h2>` |
| `cart.summary.shipping` | Shipping | `<dt>Shipping</dt><dd>€4.99</dd>` |
| `cart.summary.vat` | VAT | `<dt>incl. VAT 19%</dt><dd>€34.77</dd>` |
| `cart.summary.total` | Total | `<dt>Total</dt><dd data-testid="summary-total">€217.76</dd>` |
| `cart.checkout` | Main action (a link styled as a button, on purpose) | `<a href="/checkout" id="checkout-btn" class="btn btn-primary" data-testid="checkout">Proceed to checkout</a>`, inside the summary box |
| `cart.continue` | Link | `<a href="/products">Continue shopping</a>` |
| `cart.empty` | Danger button | `<button id="empty-cart" class="btn btn-danger">Empty cart</button>` (opens a modal) |
| `cart.empty.confirm` | Modal button | `<div role="dialog" aria-label="Empty cart?"><button class="btn btn-danger">Yes, empty cart</button>` |
| `cart.empty.keep` | Modal button | `<button class="btn btn-secondary">Keep items</button>` |

### 4.7 Checkout `/checkout`

Step bar: `<ol class="steps">` Address, Shipping, Payment, Review. Steps 1–3 each end with the **same** button, `<button class="btn btn-primary step-next">Continue</button>`. That is on purpose: scenario K04 checks that a fix found for one step's button isn't applied to the others.

| Key | Element | v1 markup |
|---|---|---|
| `co.first` | Step 1 | label "First name", `id="co-first"`, followed by `co.last` |
| `co.last` | Step 1 | label "Last name", `id="co-last"` |
| `co.street` | Step 1 | label "Street", `id="co-street"` |
| `co.houseNo` | Step 1 | label "House number", `id="co-house"` |
| `co.zip` | Step 1 | label "Post code", `id="co-zip"` |
| `co.city` | Step 1 | label "City", `id="co-city"` |
| `co.country` | Step 1 | native `<select id="co-country" name="country">`, label "Country" |
| `co.lookup` | Step 1 address search (web component, **open** shadow root) | `<address-lookup>` #shadow-root `<input id="lookup" placeholder="Start typing your address" aria-label="Address search">`, plus suggestion buttons |
| `co.toShipping` | Step 1 button | `Continue` (see above) |
| `co.ship.standard` | Step 2 radio card | `<label class="ship-option"><input type="radio" name="ship" value="standard"> Standard — €4.99</label>` |
| `co.ship.express` | Step 2 radio card | Express — €9.99 |
| `co.ship.pickup` | Step 2 radio card | Pickup — free |
| `co.toPayment` | Step 2 button | `Continue` |
| `co.pay.frame` | Step 3 iframe (cross-origin) | `<iframe id="pay-frame" name="payment" title="Card details" src="http://localhost:4001/card">` |
| `pay.card` | Inside the iframe | `<input id="card-number" autocomplete="cc-number" placeholder="1234 1234 1234 1234" aria-label="Card number">` |
| `pay.expiry` | Inside the iframe | `<input id="card-expiry" placeholder="MM / YY" aria-label="Expiry date">` |
| `pay.cvc` | Inside the iframe | `<input id="card-cvc" aria-label="Security code">` |
| `co.wallet` | Step 3 button | `<button class="btn btn-wallet">Pay with Wallet</button>` (opens a popup window) |
| `wallet.email` | Popup window | `<input id="wallet-email" type="email" aria-label="Wallet email">` |
| `wallet.next` | Popup window | `<button class="pb-btn">Next</button>` |
| `wallet.approve` | Popup window | `<button id="approve" class="pb-btn pb-primary">Approve payment</button>` |
| `co.toReview` | Step 3 button | `Continue` |
| `co.edit.address` | Step 4 (one Edit link per section) | `<section aria-label="Address">… <a class="edit-link" href="#address">Edit</a>` |
| `co.edit.shipping` | Step 4 | the same Edit link in the Shipping section |
| `co.edit.payment` | Step 4 | the same Edit link in the Payment section |
| `co.terms` | Step 4 | `<input type="checkbox" id="co-terms"><label for="co-terms">I agree to the terms and conditions</label>` |
| `co.placeOrder` | Step 4 | `<button id="place-order" class="btn btn-primary btn-lg" data-testid="place-order">Place order</button>` |

### 4.8 Order confirmation `/orders/:id/confirmation`

| Key | Element | v1 markup |
|---|---|---|
| `order.heading` | Heading | `<h1>Thank you for your order!</h1>` |
| `order.number` | Order number | `<p data-testid="order-number">Order SL-2026-000123</p>` |
| `order.invoice` | Download | `<a href="/api/orders/SL-2026-000123/invoice.pdf" download>Download invoice</a>` |
| `order.continue` | Link | `<a href="/products">Continue shopping</a>` |

### 4.9 Account `/account/*`

Side navigation: Profile, Orders, Addresses, Settings.

| Key | Element | v1 markup |
|---|---|---|
| `acct.name` | Profile field | label "Full name", `id="acct-name"` |
| `acct.email` | Profile field | label "Email", `id="acct-email"` |
| `acct.photoButton` | Profile | `<button class="btn btn-secondary">Change photo</button>` |
| `acct.photo` | Hidden file input behind that button | `<input type="file" id="avatar-input" accept="image/*" hidden>` |
| `acct.save` | Profile | `<button id="save-profile" class="btn btn-primary">Save changes</button>` |
| `acct.cancel` | Profile | `<button class="btn btn-secondary">Cancel</button>` |
| `acct.orders.sort` | Orders table headers | `<th aria-sort="descending"><button>Date</button></th>` (also Order #, Status, Total); newest first |
| `acct.order.row` | Order row (repeated) | `<tr class="order-row" data-order="SL-2026-000123">`, with Date `10/26/2026`, number, status badge and total |
| `acct.order.view` | Row button | `<button class="btn-link">View</button>` |
| `acct.order.reorder` | Row button | `<button class="btn-link">Reorder</button>` |
| `acct.order.cancel` | Row button (danger) | `<button class="btn-link danger">Cancel order</button>` |
| `acct.order.invoice` | Row icon button | `<button class="icon-btn" aria-label="Download invoice">` |
| `acct.addr.edit` | Address card (repeated) | `<button class="btn-link">Edit</button>` |
| `acct.addr.delete` | Address card | `<button class="btn-link danger">Delete</button>` |
| `acct.addr.default` | Address card (bad markup on purpose: no role) | `<span class="link-like" onclick>Set as default</span>` |
| `acct.set.email` | Settings | `<input type="checkbox" id="notify-email"><label for="notify-email">Email notifications</label>` |
| `acct.set.sms` | Settings | the same pattern, "SMS notifications" |
| `acct.set.theme` | Settings | `<select id="theme">` Light / Dark |
| `acct.set.save` | Settings | `<button class="btn btn-primary">Save settings</button>`, the only `.btn-primary` on the page |
| `acct.delete` | Danger zone, below the settings | `<button class="btn btn-danger" data-testid="delete-account">Delete account</button>` (opens a modal) |
| `acct.delete.type` | Modal | `<input aria-label="Type DELETE to confirm">` |
| `acct.delete.confirm` | Modal (danger) | `<button class="btn btn-danger">Delete permanently</button>`, on the left |
| `acct.delete.cancel` | Modal | `<button class="btn btn-secondary">Cancel</button>`, on the right |

### 4.10 Admin `/admin` (signed in as the admin user)

| Key | Element | v1 markup |
|---|---|---|
| `admin.grid` | Data grid | `role="grid"` with 1,000 rows, virtualized (about 30 rows in the page at a time) |
| `admin.grid.filter` | Column filter | `<input placeholder="Filter by name">` |
| `admin.grid.select` | Row checkbox | `<input type="checkbox" aria-label="Select row TR2">` |
| `admin.grid.cell` | Cell | `role="gridcell"`; columns Name, SKU, Price, Stock in that order |
| `admin.grid.price` | Editable cell | double-click a Price cell to edit it in place |
| `admin.bulk.delete` | Danger button | `<button class="btn btn-danger">Delete selected</button>` |
| `admin.export` | Download | `<button class="btn">Export CSV</button>` |
| `admin.featured` | Drag-and-drop list | `<ul class="featured-list"><li draggable="true" class="featured-item">Trail Runner 2</li>…` |
| `admin.editor` | Rich text editor | `<div contenteditable="true" role="textbox" aria-label="Product description">` |
| `admin.editor.bold` | Editor toolbar | `<button class="tb-btn" aria-label="Bold">B</button>` (and Italic, Link) |
| `admin.saveDraft` | Button | `<button class="btn btn-secondary">Save draft</button>` |
| `admin.publish` | Button | `<button class="btn btn-primary">Save and publish</button>` |
| `admin.chart` | Chart | `<canvas aria-label="Sales by month" width="600" height="300">`; tests click bars by position |

### 4.11 Help `/help`

| Key | Element | v1 markup |
|---|---|---|
| `help.faq.q` | Accordion (8 questions) | `<button class="faq-q" aria-expanded="false" aria-controls="faq-1">How long does shipping take?</button>` |
| `help.contact.name` | Contact form | label "Your name" |
| `help.contact.email` | Contact form | label "Email" |
| `help.contact.subject` | Contact form | native `<select>` Order, Return, Other |
| `help.contact.message` | Contact form | `<textarea aria-label="Message">` |
| `help.contact.file` | Contact form | visible `<input type="file" aria-label="Attachment">` |
| `help.contact.send` | Contact form | `<button type="submit" class="bg-blue-600 px-4 py-2 rounded text-white">Send message</button>` |
| `help.tooltip` | Help icon | `<span class="help-icon" title="More info" tabindex="0">?</span>` |
| `help.chat` | Chat widget (third-party iframe, bottom right) | `<iframe id="chat-widget" title="Chat with us" src="http://localhost:4002/widget">` |

### 4.12 Deals `/deals`

| Key | Element | v1 markup |
|---|---|---|
| `deals.countdown` | Countdown, ticks every second | `<p class="countdown">Ends in 02:13:44</p>` |
| `deals.hero.cta` | A/B banner button | `<a class="btn btn-primary hero-cta" href="/products?sale=1">Shop the sale</a>`; variant B says "See deals" |
| `deals.carousel` | Auto-rotating carousel (every 3 s) | `<section aria-roledescription="carousel">` with product cards |
| `deals.carousel.next` | Carousel button | `<button aria-label="Next slide">` |
| `deals.lazy` | "More deals" section | `<section id="more-deals">`, loaded only when scrolled into view |
| `deals.feed` | Infinite list | loads 12 more items at the bottom |

### 4.13 System pages

| Key | Element | v1 markup |
|---|---|---|
| `sys.404` | Not found | `<h1>Page not found</h1>` |
| `sys.500` | Server error | `<h1>Something went wrong</h1><button>Try again</button>` |
| `sys.expired` | Session expired | Login page with `<p role="alert">Your session expired. Please log in again.</p>` |

---

## 5. Tests the site needs (outline only)

The site is half of the setup. The other half is a test suite written against v1. The catalog says which journeys each switch touches.

**20 user journeys:**

| ID | Journey | ID | Journey |
|---|---|---|---|
| J01 | Log in and log out | J11 | Checkout with wallet popup |
| J02 | Wrong password shows an error | J12 | Order confirmation and invoice download |
| J03 | Register | J13 | Edit profile and upload a photo |
| J04 | Search with suggestions | J14 | Orders: sort, view, reorder, cancel (stops at the confirm step) |
| J05 | Filter, sort and page through products | J15 | Addresses: edit, set default |
| J06 | Product page: size, colour, quantity, add to cart | J16 | Settings, and Delete account (always cancels) |
| J07 | Write a review | J17 | Admin: grid filter, price edit, drag and drop, editor, save draft |
| J08 | Cart: quantity, remove, save for later, coupon | J18 | Help: FAQ, contact form with file, chat |
| J09 | Empty cart (confirm and cancel) | J19 | Deals: banner, carousel, lazy section, feed |
| J10 | Checkout with card (iframe) | J20 | Language switch and mobile menu |

**Six locator styles: the same journeys, written six times through page objects.** Each style is its own Playwright project, so one switch's effect can be measured per style:

| Project | Locator style |
|---|---|
| `style-css` | ids, classes, attributes |
| `style-xpath` | XPath |
| `style-role` | `getByRole`, `getByLabel`, `getByPlaceholder` (Playwright's recommended style) |
| `style-text` | `getByText` and text filters |
| `style-testid` | `getByTestId` |
| `style-recorded` | Messy, recorder-like: `nth()`, long CSS paths, absolute XPath |

That makes 20 journeys × 6 styles = 120 tests per run. Two kinds of test are included on purpose:
- **Absence checks** (`toBeHidden()`), for scenario B06.
- **Dangerous journeys** that go as far as the confirm step and then cancel. A test never really deletes or pays.

---

## 6. Releases

Every switch can run on its own (scenario mode). Releases bundle compatible switches into realistic versions, with at most one switch per element unless the release says the changes stack. The exact lists and expected-result counts are in [scenario-catalog.md § Releases](scenario-catalog.md#releases).

| Release | What it is | What a good engine does |
|---|---|---|
| `v1` | Baseline | All pass; fingerprints saved (K01) |
| `v1.1` | Cosmetic only (colours, layout, CSS-only text case) | All pass; zero heals (false-alarm check, K10) |
| `v2` | Big training release, about 45 switches on different elements | Heals the healable ones, holds back the rest, flags the silent ones |
| `v3` | v2 plus a second wave, some on elements already changed in v2 | Uses fingerprints saved after the approved v2 run (K08) |
| `copy` | Copywriting release: many button texts at once | One fix per locator, shared by every test that uses it (K03) |
| `redesign` | Big structural changes on a few pages | Mostly abstains; wrong heals must stay at zero |
| `chaos` | Timing, flaky, network and overlay switches only. Switches that break every journey (cookie banner, login rate limit, dead back end, and so on) run alone, or they would hide the rest. | Zero heals (K11) |
| `de` | German texts and formats | Heals actions through stable attributes; text checks stay red |
| `mobile` | Viewport cases | Classifies as viewport or flow change |
| `outage` | Back end down | Stops; heals nothing (E02) |
| `rollback` | Back to v1 after the v2 fixes were approved | All pass; the approved fixes cause no failures (K09) |
| `holdout-*` | Random mutator, seeded, at 5%, 10% and 20% | Final score only, never used for tuning (K17) |

---

## 7. Scoring

After each run, a small script compares what the engine did with the answer key.

| Outcome | Meaning | How bad |
|---|---|---|
| Right heal | Healed, and `data-gt` of the new target equals the expected key | Good |
| Right hold-back | Didn't heal when the answer was FAIL, ASK-AI, RISKY or another class | Good |
| Right class | Labelled TIMING, NETWORK, ENV, FLAKY or BLOCKED correctly | Good |
| Silent case caught | Flagged a SILENT or WARN scenario | Good |
| Missed heal | Abstained where HEAL was expected | Costs time, not trust |
| Wrong class | For example, called a network failure a timing failure | Medium |
| Wrong heal | Healed to a different element | Bad |
| Healed a real failure | Healed when the answer was FAIL, ENV, NETWORK or TIMING | **Worst: hides a bug** |
| Dangerous mistake | Applied a fix to a RISKY step, or healed *into* a dangerous element | **Must be zero** |

The numbers we report, per release, per change type and per locator style:
- heal precision (right heals ÷ all heals)
- heal recall (right heals ÷ expected heals)
- false-repair rate
- abstain rate
- classification accuracy
- silent-catch rate
- dangerous mistakes
- time per heal

---

## 8. Build phases (for later)

| Phase | Pages | Mechanics | Scenarios |
|---|---|---|---|
| 1 | Layout, Login, Products, Product detail, Cart, Checkout (plain fields only), Confirmation | Switch helper, `data-gt`, answer key, seed data, sessions, releases v1 / v1.1 / v2 (phase 1 part) | All `P1` rows in the catalog |
| 2 | Register, Account, PayBox iframe and popup, address web component | Portals, native dialogs, network and flaky knobs, `de`, generated attributes | All `P2` rows |
| 3 | Admin, Help, Deals, system pages, ChatNow | Closed shadow root, canvas, random mutator and holdout releases | All `P3` rows |

---

## 9. Open questions

1. **Framework.** React first. Many German enterprises use Angular. Should we add a second, Angular version of a few pages later?
2. **Locators inside assertions.** Our rule says never heal assertion locators. A18 (renamed test-id on the cart badge, used only in a check) and B04 (a missing error message) show the two sides of that rule. The scores from both will tell us whether the rule should ever be relaxed.
3. **More than one pass 2.** K05 has two breaks in one test. Do we allow pass 3, or report "partly healed"?
4. **A second app.** One app risks fitting the engine to one codebase. Later validation should add ReproBreak (449 real Playwright and Cypress breaks) and one real open-source app.
