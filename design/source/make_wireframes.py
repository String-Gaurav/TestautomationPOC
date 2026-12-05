"""Draw design/wireframes.svg: every ShopLab page, with a badge per element = scenarios that change it.

Usage: python3 make_wireframes.py <counts.json> <out.svg>
"""
import html
import json
import sys

counts_path, out_path = sys.argv[1:3]
data = json.load(open(counts_path))
KC = data["key_counts"]
IDS = data["per_key_ids"]
DEFINED = set(data["defined"])

DANGER = {"co.placeOrder", "acct.delete", "acct.delete.confirm", "wallet.approve", "cart.empty",
          "cart.empty.confirm", "admin.bulk.delete", "acct.order.cancel", "acct.addr.delete"}

W = 1400
COLW, GAP, MARGIN = 440, 20, 20
PAD = 12
drawn_keys = set()


def esc(s):
    return html.escape(s, quote=True)


# Each frame: (title, url, inner height, items). Item kinds:
# ("area", x, y, w, h, label, key_or_None, dashed)
# ("el", x, y, w, h, label, key, kind)   kind: btn | input | text | img | link
# ("note", x, y, text)
FRAMES = [
    ("Layout on every page", "localhost:4000/*", 356, [
        ("area", 0, 0, 416, 80, "Header", None, False),
        ("el", 6, 20, 50, 24, "Logo", "app.logo", "img"),
        ("el", 62, 20, 84, 24, "Products", "app.nav.products", "link"),
        ("el", 152, 20, 64, 24, "Deals", "app.nav.deals", "link"),
        ("el", 222, 20, 58, 24, "Help", "app.nav.help", "link"),
        ("el", 286, 20, 124, 24, "Search products", "app.search", "input"),
        ("el", 6, 50, 60, 24, "EN ▾", "app.lang", "input"),
        ("el", 72, 50, 86, 24, "Account ▾", "app.account", "btn"),
        ("el", 164, 50, 84, 24, "Log out", "app.logout", "link"),
        ("el", 306, 50, 42, 24, "🛒", "app.cart", "btn"),
        ("el", 360, 50, 50, 24, "2", "app.cartCount", "text"),
        ("area", 62, 88, 160, 50, "Mega menu (on hover)", None, True),
        ("el", 72, 106, 84, 24, "Shoes", "app.megamenu.shoes", "link"),
        ("area", 248, 88, 162, 50, "Suggestions", None, True),
        ("el", 256, 106, 146, 24, "Trail Runner 2", "app.search.suggestion", "text"),
        ("area", 0, 150, 416, 52, "Cookie banner", None, True),
        ("el", 200, 166, 100, 28, "Accept all", "app.cookie.accept", "btn"),
        ("el", 306, 166, 104, 28, "Reject", "app.cookie.reject", "btn"),
        ("el", 236, 214, 174, 30, "Added to cart", "app.toast", "text"),
        ("area", 0, 256, 416, 52, "Footer", None, False),
        ("el", 8, 276, 200, 26, "Your email", "app.newsletter.email", "input"),
        ("el", 214, 276, 100, 26, "Subscribe", "app.newsletter.submit", "btn"),
        ("el", 0, 320, 180, 30, "☰  Open menu (mobile)", "app.hamburger", "btn"),
    ]),
    ("Login", "localhost:4000/login", 270, [
        ("el", 0, 0, 416, 32, "Email", "login.email", "input"),
        ("el", 0, 40, 416, 32, "Password", "login.password", "input"),
        ("el", 378, 44, 32, 24, "👁", "login.showPassword", "btn"),
        ("el", 0, 82, 150, 24, "☐ Remember me", "login.remember", "text"),
        ("el", 260, 82, 156, 24, "Forgot password?", "login.forgot", "link"),
        ("el", 0, 114, 416, 30, "Error box (hidden until shown)", "login.error", "text"),
        ("area", 0, 152, 416, 62, "form-actions", None, False),
        ("el", 6, 172, 198, 34, "Log in", "login.submit", "btn"),
        ("el", 212, 172, 198, 34, "Continue with SSO", "login.sso", "btn"),
        ("el", 0, 224, 150, 24, "Create account", "login.register", "link"),
    ]),
    ("Register", "localhost:4000/register", 320, [
        ("el", 0, 0, 416, 32, "Full name", "reg.fullName", "input"),
        ("el", 0, 40, 416, 32, "Email", "reg.email", "input"),
        ("el", 0, 76, 416, 20, "Please enter a valid email", "reg.error.email", "text"),
        ("el", 0, 104, 204, 32, "Password", "reg.password", "input"),
        ("el", 212, 104, 204, 32, "Confirm password", "reg.confirm", "input"),
        ("el", 0, 144, 204, 32, "Country ▾", "reg.country", "input"),
        ("el", 212, 144, 204, 32, "Date of birth", "reg.dob", "btn"),
        ("area", 212, 184, 204, 86, "Calendar", None, True),
        ("el", 254, 214, 44, 30, "14", "reg.dob.day", "btn"),
        ("el", 0, 184, 204, 32, "◉ Yes  ○ No thanks", "reg.newsletter", "text"),
        ("el", 0, 224, 204, 26, "☐ I accept the terms", "reg.terms", "text"),
        ("el", 0, 280, 204, 36, "Create account", "reg.submit", "btn"),
    ]),
    ("Product list", "localhost:4000/products", 340, [
        ("area", 0, 0, 122, 220, "Filters", None, False),
        ("el", 8, 22, 106, 40, "☐ Shoes ☐ Shirts", "plp.filter.category", "text"),
        ("el", 8, 70, 106, 30, "Price ●──●", "plp.filter.price", "input"),
        ("el", 8, 108, 106, 28, "Brand ▾", "plp.filter.brand", "input"),
        ("el", 8, 144, 106, 28, "In stock only", "plp.filter.inStock", "btn"),
        ("el", 8, 180, 106, 28, "Clear filters", "plp.filter.clear", "link"),
        ("el", 132, 0, 96, 28, "48 products", "plp.count", "text"),
        ("el", 234, 0, 112, 28, "Sort by ▾", "plp.sort", "input"),
        ("el", 352, 0, 64, 28, "▦ ☰", "plp.view", "btn"),
        ("area", 132, 36, 284, 224, "Grid", None, False),
        ("el", 138, 56, 136, 198, "", "plp.card", "area"),
        ("el", 144, 76, 124, 52, "Image", "plp.card.image", "img"),
        ("el", 144, 134, 124, 22, "Trail Runner 2", "plp.card.name", "link"),
        ("el", 144, 162, 84, 22, "€89.00", "plp.card.price", "text"),
        ("el", 236, 162, 32, 22, "♡", "plp.card.wish", "btn"),
        ("el", 144, 192, 124, 30, "Add to cart", "plp.card.add", "btn"),
        ("note", 282, 140, "… 47 more cards"),
        ("el", 132, 270, 80, 28, "Previous", "plp.page.prev", "btn"),
        ("note", 236, 289, "1   2   3"),
        ("el", 336, 270, 80, 28, "Next", "plp.page.next", "btn"),
        ("el", 0, 310, 416, 26, "No products found (empty state)", "plp.empty", "text"),
    ]),
    ("Product detail", "localhost:4000/products/TR2", 404, [
        ("el", 0, 0, 416, 18, "Home › Shoes › Trail Runner 2", "pdp.breadcrumb", "text"),
        ("area", 0, 26, 184, 150, "Main image", None, False),
        ("el", 150, 32, 28, 22, "×", "pdp.zoom.close", "btn"),
        ("el", 0, 182, 184, 30, "▢ ▢ ▢ ▢", "pdp.thumb", "btn"),
        ("el", 196, 26, 220, 26, "Trail Runner 2", "pdp.title", "text"),
        ("el", 196, 58, 100, 22, "€89.00", "pdp.price", "text"),
        ("el", 302, 58, 114, 22, "Only 3 left", "pdp.stock", "text"),
        ("el", 196, 86, 220, 28, "S  M  L  XL", "pdp.size", "btn"),
        ("el", 196, 120, 220, 28, "● ● ●", "pdp.color", "btn"),
        ("el", 196, 154, 30, 28, "−", "pdp.qty.dec", "btn"),
        ("el", 230, 154, 60, 28, "1", "pdp.qty.input", "input"),
        ("el", 294, 154, 30, 28, "+", "pdp.qty.inc", "btn"),
        ("el", 196, 188, 108, 34, "Add to cart", "pdp.add", "btn"),
        ("el", 310, 188, 106, 34, "Buy now", "pdp.buy", "btn"),
        ("el", 0, 232, 132, 26, "Description", "pdp.tab.description", "btn"),
        ("el", 138, 232, 132, 26, "Specifications", "pdp.tab.specs", "btn"),
        ("el", 276, 232, 140, 26, "Reviews (12)", "pdp.tab.reviews", "btn"),
        ("el", 0, 266, 132, 26, "Helpful (3)", "pdp.review.helpful", "btn"),
        ("el", 276, 266, 140, 26, "Write a review", "pdp.review.write", "btn"),
        ("el", 0, 302, 252, 98, "", "pdp.review.modal", "area"),
        ("el", 8, 326, 236, 28, "Your review", "pdp.review.text", "input"),
        ("el", 8, 362, 120, 30, "Submit review", "pdp.review.submit", "btn"),
        ("el", 186, 306, 28, 22, "×", "pdp.review.close", "btn"),
        ("area", 262, 302, 154, 98, "Related products", None, False),
        ("el", 270, 362, 138, 30, "Add to cart", "pdp.related.add", "btn"),
    ]),
    ("Cart", "localhost:4000/cart", 292, [
        ("el", 0, 0, 252, 96, "", "cart.row", "area"),
        ("el", 6, 22, 110, 24, "Trail Runner 2", "cart.row.name", "link"),
        ("el", 120, 22, 66, 24, "− 2 +", "cart.row.qty", "input"),
        ("el", 190, 22, 56, 24, "€178", "cart.row.total", "text"),
        ("el", 6, 56, 80, 26, "Remove", "cart.row.remove", "link"),
        ("el", 92, 56, 112, 26, "Save for later", "cart.row.later", "link"),
        ("area", 0, 104, 252, 44, "Saved for later", None, False),
        ("el", 130, 112, 116, 28, "Move to cart", "cart.saved.move", "link"),
        ("el", 0, 156, 160, 30, "Coupon code", "cart.coupon.input", "input"),
        ("el", 166, 156, 86, 30, "Apply", "cart.coupon.apply", "btn"),
        ("el", 0, 192, 252, 20, "Coupon SAVE10 applied", "cart.coupon.message", "text"),
        ("area", 260, 0, 156, 200, "Summary box", None, False),
        ("el", 266, 20, 144, 22, "Order summary", "cart.summary.heading", "text"),
        ("el", 266, 46, 144, 20, "Shipping €4.99", "cart.summary.shipping", "text"),
        ("el", 266, 70, 144, 20, "VAT 19%", "cart.summary.vat", "text"),
        ("el", 266, 94, 144, 24, "Total €217.76", "cart.summary.total", "text"),
        ("el", 266, 124, 144, 40, "Proceed to checkout", "cart.checkout", "btn"),
        ("el", 266, 170, 144, 22, "Continue shopping", "cart.continue", "link"),
        ("el", 0, 228, 128, 32, "Empty cart", "cart.empty", "btn"),
        ("area", 140, 212, 276, 76, "Modal: Empty cart?", None, True),
        ("el", 148, 244, 128, 34, "Yes, empty cart", "cart.empty.confirm", "btn"),
        ("el", 282, 244, 126, 34, "Keep items", "cart.empty.keep", "btn"),
    ]),
    ("Checkout (4 steps)", "localhost:4000/checkout", 460, [
        ("area", 0, 0, 204, 306, "1 · Address", None, False),
        ("el", 8, 22, 92, 28, "First name", "co.first", "input"),
        ("el", 104, 22, 92, 28, "Last name", "co.last", "input"),
        ("el", 8, 56, 130, 28, "Street", "co.street", "input"),
        ("el", 142, 56, 54, 28, "No.", "co.houseNo", "input"),
        ("el", 8, 90, 96, 28, "Post code", "co.zip", "input"),
        ("el", 108, 90, 88, 28, "City", "co.city", "input"),
        ("el", 8, 124, 188, 28, "Country ▾", "co.country", "input"),
        ("area", 8, 160, 188, 62, "<address-lookup> shadow root", None, True),
        ("el", 14, 184, 176, 30, "Start typing your address", "co.lookup", "input"),
        ("el", 8, 232, 120, 32, "Continue", "co.toShipping", "btn"),
        ("area", 212, 0, 204, 180, "2 · Shipping", None, False),
        ("el", 220, 22, 188, 28, "○ Standard €4.99", "co.ship.standard", "text"),
        ("el", 220, 56, 188, 28, "○ Express €9.99", "co.ship.express", "text"),
        ("el", 220, 90, 188, 28, "○ Pickup free", "co.ship.pickup", "text"),
        ("el", 220, 130, 120, 32, "Continue", "co.toPayment", "btn"),
        ("area", 212, 188, 204, 168, "3 · Payment", None, False),
        ("el", 220, 210, 188, 44, "PayBox iframe :4001", "co.pay.frame", "area"),
        ("el", 220, 262, 188, 30, "Pay with Wallet", "co.wallet", "btn"),
        ("el", 220, 304, 120, 32, "Continue", "co.toReview", "btn"),
        ("area", 0, 314, 204, 146, "4 · Review", None, False),
        ("el", 8, 336, 188, 24, "Edit (Address section)", "co.edit.address", "link"),
        ("el", 8, 364, 92, 24, "Edit shipping", "co.edit.shipping", "link"),
        ("el", 104, 364, 92, 24, "Edit payment", "co.edit.payment", "link"),
        ("el", 8, 392, 188, 24, "☐ I agree to the terms", "co.terms", "text"),
        ("el", 8, 422, 188, 32, "Place order", "co.placeOrder", "btn"),
        ("note", 220, 380, "Steps 1–3 all end in the"),
        ("note", 220, 396, "same \"Continue\" button,"),
        ("note", 220, 412, "on purpose (K04)."),
    ]),
    ("PayBox, wallet and confirmation", "localhost:4001  ·  /orders/:id", 368, [
        ("area", 0, 0, 416, 112, "localhost:4001/card, inside the checkout iframe", None, True),
        ("el", 8, 24, 400, 30, "Card number", "pay.card", "input"),
        ("el", 8, 62, 196, 30, "MM / YY", "pay.expiry", "input"),
        ("el", 212, 62, 196, 30, "Security code", "pay.cvc", "input"),
        ("area", 0, 122, 416, 112, "localhost:4001/wallet, a popup window", None, True),
        ("el", 8, 146, 400, 30, "Wallet email", "wallet.email", "input"),
        ("el", 8, 186, 120, 32, "Next", "wallet.next", "btn"),
        ("el", 136, 186, 272, 32, "Approve payment", "wallet.approve", "btn"),
        ("area", 0, 244, 416, 120, "/orders/:id/confirmation", None, False),
        ("el", 8, 266, 400, 26, "Thank you for your order!", "order.heading", "text"),
        ("el", 8, 298, 260, 24, "Order SL-2026-000123", "order.number", "text"),
        ("el", 8, 328, 186, 30, "Download invoice", "order.invoice", "link"),
        ("el", 202, 328, 206, 30, "Continue shopping", "order.continue", "link"),
    ]),
    ("Account", "localhost:4000/account/*", 460, [
        ("area", 0, 0, 90, 228, "Side nav", None, False),
        ("note", 10, 40, "Profile"), ("note", 10, 62, "Orders"),
        ("note", 10, 84, "Addresses"), ("note", 10, 106, "Settings"),
        ("area", 100, 0, 316, 112, "Profile", None, False),
        ("el", 108, 22, 150, 26, "Full name", "acct.name", "input"),
        ("el", 262, 22, 146, 26, "Email", "acct.email", "input"),
        ("el", 108, 54, 120, 24, "Change photo", "acct.photoButton", "btn"),
        ("el", 232, 54, 176, 24, "hidden file input", "acct.photo", "input"),
        ("el", 108, 84, 140, 24, "Save changes", "acct.save", "btn"),
        ("el", 252, 84, 100, 24, "Cancel", "acct.cancel", "btn"),
        ("area", 100, 120, 316, 108, "Orders", None, False),
        ("el", 108, 140, 300, 20, "Date ▾  Order #  Status  Total", "acct.orders.sort", "text"),
        ("el", 108, 164, 300, 58, "", "acct.order.row", "area"),
        ("el", 114, 192, 58, 24, "View", "acct.order.view", "link"),
        ("el", 176, 192, 70, 24, "Reorder", "acct.order.reorder", "link"),
        ("el", 250, 192, 98, 24, "Cancel order", "acct.order.cancel", "link"),
        ("el", 352, 192, 50, 24, "⤓", "acct.order.invoice", "btn"),
        ("area", 0, 236, 416, 42, "Address card", None, False),
        ("el", 150, 246, 66, 24, "Edit", "acct.addr.edit", "link"),
        ("el", 222, 246, 70, 24, "Delete", "acct.addr.delete", "link"),
        ("el", 298, 246, 112, 24, "Set as default", "acct.addr.default", "text"),
        ("area", 0, 286, 416, 174, "Settings and Danger zone", None, False),
        ("el", 8, 308, 190, 24, "☐ Email notifications", "acct.set.email", "text"),
        ("el", 206, 308, 190, 24, "☐ SMS notifications", "acct.set.sms", "text"),
        ("el", 8, 338, 120, 24, "Theme ▾", "acct.set.theme", "input"),
        ("el", 8, 370, 140, 28, "Save settings", "acct.set.save", "btn"),
        ("el", 8, 414, 140, 32, "Delete account", "acct.delete", "btn"),
        ("area", 158, 348, 258, 106, "Modal: delete account", None, True),
        ("el", 166, 372, 242, 26, "Type DELETE to confirm", "acct.delete.type", "input"),
        ("el", 166, 408, 124, 34, "Delete permanently", "acct.delete.confirm", "btn"),
        ("el", 296, 408, 112, 34, "Cancel", "acct.delete.cancel", "btn"),
    ]),
    ("Admin", "localhost:4000/admin", 398, [
        ("el", 0, 0, 180, 28, "Filter by name", "admin.grid.filter", "input"),
        ("el", 186, 0, 124, 28, "Delete selected", "admin.bulk.delete", "btn"),
        ("el", 316, 0, 100, 28, "Export CSV", "admin.export", "btn"),
        ("el", 0, 36, 416, 148, "", "admin.grid", "area"),
        ("note", 8, 74, "Name        SKU      Price     Stock"),
        ("el", 8, 86, 26, 24, "☐", "admin.grid.select", "input"),
        ("el", 40, 86, 150, 24, "Trail Runner 2", "admin.grid.cell", "text"),
        ("el", 196, 86, 80, 24, "€89.00", "admin.grid.price", "text"),
        ("note", 8, 170, "1,000 rows; about 30 are in the page at a time"),
        ("el", 0, 192, 200, 92, "▤ drag to reorder", "admin.featured", "text"),
        ("el", 210, 192, 206, 92, "", "admin.editor", "area"),
        ("el", 218, 214, 32, 24, "B", "admin.editor.bold", "btn"),
        ("el", 0, 292, 130, 30, "Save draft", "admin.saveDraft", "btn"),
        ("el", 136, 292, 150, 30, "Save and publish", "admin.publish", "btn"),
        ("el", 0, 330, 416, 66, "▁▃▅▂▆  canvas chart", "admin.chart", "img"),
    ]),
    ("Help", "localhost:4000/help", 318, [
        ("area", 0, 0, 416, 92, "FAQ", None, False),
        ("el", 8, 22, 400, 28, "How long does shipping take?  ▾", "help.faq.q", "btn"),
        ("note", 14, 70, "… 7 more questions"),
        ("area", 0, 100, 300, 214, "Contact form", None, False),
        ("el", 8, 122, 140, 26, "Your name", "help.contact.name", "input"),
        ("el", 152, 122, 140, 26, "Email", "help.contact.email", "input"),
        ("el", 8, 154, 284, 26, "Subject ▾", "help.contact.subject", "input"),
        ("el", 8, 186, 284, 50, "Message", "help.contact.message", "input"),
        ("el", 8, 242, 284, 26, "Attachment", "help.contact.file", "input"),
        ("el", 8, 276, 140, 30, "Send message", "help.contact.send", "btn"),
        ("el", 312, 122, 34, 26, "?", "help.tooltip", "text"),
        ("el", 310, 226, 106, 88, "ChatNow", "help.chat", "area"),
    ]),
    ("Deals and system pages", "localhost:4000/deals  ·  /404  ·  /500", 350, [
        ("el", 0, 0, 416, 26, "Ends in 02:13:44", "deals.countdown", "text"),
        ("area", 0, 34, 416, 70, "A/B banner", None, False),
        ("el", 140, 62, 136, 32, "Shop the sale", "deals.hero.cta", "btn"),
        ("el", 0, 112, 416, 80, "Carousel (rotates every 3 s)", "deals.carousel", "area"),
        ("el", 376, 140, 32, 30, "›", "deals.carousel.next", "btn"),
        ("el", 0, 200, 202, 52, "More deals (on scroll)", "deals.lazy", "area"),
        ("el", 214, 200, 202, 52, "Infinite feed", "deals.feed", "area"),
        ("area", 0, 262, 416, 84, "System pages", None, False),
        ("el", 8, 290, 128, 40, "Page not found", "sys.404", "text"),
        ("el", 144, 290, 128, 40, "Something went wrong", "sys.500", "text"),
        ("el", 280, 290, 128, 40, "Session expired", "sys.expired", "text"),
    ]),
]

out = []
bands = []


def badge(x, y, n, tip):
    cls = "b1" if n <= 2 else ("b2" if n <= 5 else "b3")
    out.append(f'<g><title>{esc(tip)}</title><circle cx="{x}" cy="{y}" r="8.5" class="{cls}"/>'
               f'<text x="{x}" y="{y + 3.5}" class="bt" text-anchor="middle">{n}</text></g>')


def fit(label, w, px=5.9):
    maxc = max(1, int((w - 10) / px))
    return label if len(label) <= maxc else label[: maxc - 1] + "…"


def draw_frame(fx, fy, title, url, inner_h, items):
    fw = COLW
    fh = 34 + 30 + inner_h + PAD
    page_ids = set()
    for it in items:
        if it[0] == "el" and it[6] in IDS:
            page_ids |= set(IDS[it[6]])
    bands.append(f'<rect x="{fx}" y="{fy}" width="{fw}" height="{fh}" rx="12" class="frame"/>')
    bands.append(f'<rect x="{fx}" y="{fy}" width="{fw}" height="30" rx="12" class="chrome"/>')
    bands.append(f'<rect x="{fx}" y="{fy + 18}" width="{fw}" height="12" class="chrome"/>')
    for i, c in enumerate(("d1", "d2", "d3")):
        bands.append(f'<circle cx="{fx + 16 + i * 14}" cy="{fy + 15}" r="4.5" class="{c}"/>')
    bands.append(f'<rect x="{fx + 64}" y="{fy + 7}" width="{fw - 76}" height="16" rx="8" class="urlbar"/>')
    bands.append(f'<text x="{fx + 74}" y="{fy + 19}" class="url">{esc(url)}</text>')
    out.append(f'<text x="{fx + PAD}" y="{fy + 54}" class="ft">{esc(title)}</text>')
    out.append(f'<text x="{fx + fw - PAD}" y="{fy + 54}" class="fs" text-anchor="end">'
               f'{len(page_ids)} scenarios</text>')
    ox, oy = fx + PAD, fy + 34 + 30
    later = []
    for it in items:
        kind = it[0]
        if kind == "area":
            _, x, y, w, h, label, key, dashed = it
            d = ' stroke-dasharray="5 4"' if dashed else ""
            out.append(f'<rect x="{ox + x}" y="{oy + y}" width="{w}" height="{h}" rx="6" class="area"{d}/>')
            out.append(f'<text x="{ox + x + 6}" y="{oy + y + 13}" class="al">{esc(fit(label, w, 5.6))}</text>')
        elif kind == "note":
            _, x, y, s = it
            out.append(f'<text x="{ox + x}" y="{oy + y}" class="note">{esc(s)}</text>')
        else:
            _, x, y, w, h, label, key, ekind = it
            drawn_keys.add(key)
            n = KC.get(key, 0)
            cls = {"btn": "e-btn", "input": "e-in", "text": "e-tx", "img": "e-img", "link": "e-ln",
                   "area": "e-area"}[ekind]
            if key in DANGER:
                cls += " danger"
            ids = IDS.get(key, [])
            tip = f"{key}: " + (", ".join(ids) if ids else "no hand-written switch")
            dash = ' stroke-dasharray="5 4"' if ekind == "area" else ""
            out.append(f'<g><title>{esc(tip)}</title>'
                       f'<rect x="{ox + x}" y="{oy + y}" width="{w}" height="{h}" rx="5" class="{cls}"{dash}/>')
            if ekind == "area":
                out.append(f'<text x="{ox + x + 6}" y="{oy + y + 13}" class="al">'
                           f'{esc(fit(label or key, w - 24, 5.6))}</text>')
                if label:
                    out.append(f'<text x="{ox + x + 6}" y="{oy + y + 26}" class="key">{esc(key)}</text>')
                else:
                    pass
            else:
                show_key = h >= 30 and w >= 96
                ty = oy + y + (h / 2) + (0 if show_key else 4)
                tcls = "lbl-b" if ekind == "btn" else "lbl"
                reserve = 20 if (n and w >= 50) else 0
                out.append(f'<text x="{ox + x + 6}" y="{ty - (3 if show_key else 0)}" class="{tcls}">'
                           f'{esc(fit(label, w - reserve))}</text>')
                if show_key:
                    out.append(f'<text x="{ox + x + 6}" y="{ty + 10}" class="key">{esc(fit(key, w - reserve, 5.4))}</text>')
            out.append("</g>")
            if n:
                if ekind == "area":
                    bx, by = ox + x + w - 12, oy + y + 12
                elif w < 50:
                    bx, by = ox + x + w - 1, oy + y + 1
                else:
                    bx, by = ox + x + w - 12, oy + y + h / 2
                later.append((bx, by, n, tip))
    for bx, by, n, tip in later:
        badge(bx, by, n, tip)
    return fh


# header
y0 = 20
out.append(f'<text x="{MARGIN}" y="{y0 + 26}" class="title">ShopLab wireframes (v1)</text>')
out.append(f'<text x="{MARGIN}" y="{y0 + 50}" class="sub">Every page of the demo shop as tests see it in v1. '
           f'A badge is the number of hand-written scenarios that change that element; hover an element '
           f'for its key and scenario IDs. Design only; nothing is built yet.</text>')
# legend
lx, ly = MARGIN, y0 + 70
legend = [("e-btn", "button"), ("e-in", "field"), ("e-ln", "link"), ("e-tx", "text"),
          ("e-btn danger", "dangerous action")]
for cls, lab in legend:
    out.append(f'<rect x="{lx}" y="{ly}" width="26" height="16" rx="4" class="{cls}"/>')
    out.append(f'<text x="{lx + 32}" y="{ly + 12}" class="lbl">{lab}</text>')
    lx += 32 + len(lab) * 6.6 + 18
out.append(f'<rect x="{lx}" y="{ly}" width="26" height="16" rx="4" class="area" stroke-dasharray="5 4"/>')
out.append(f'<text x="{lx + 32}" y="{ly + 12}" class="lbl">iframe, popup, shadow root or modal</text>')
lx += 32 + 220 + 18
for cls, lab, n in (("b1", "1–2 scenarios", 2), ("b2", "3–5", 4), ("b3", "6 or more", 9)):
    out.append(f'<circle cx="{lx + 10}" cy="{ly + 8}" r="8.5" class="{cls}"/>'
               f'<text x="{lx + 10}" y="{ly + 11.5}" class="bt" text-anchor="middle">{n}</text>')
    out.append(f'<text x="{lx + 26}" y="{ly + 12}" class="lbl">{lab}</text>')
    lx += 26 + len(lab) * 6.6 + 18

top = y0 + 104
y = top
for r in range(0, len(FRAMES), 3):
    row = FRAMES[r:r + 3]
    hs = []
    for c, fr in enumerate(row):
        fx = MARGIN + c * (COLW + GAP)
        hs.append(draw_frame(fx, y, *fr))
    y += max(hs) + GAP

H = y + 10
missing = sorted(DEFINED - drawn_keys)
extra = sorted(drawn_keys - DEFINED)

style = """
svg{--bg:#ffffff;--frame:#ffffff;--frame-s:#d5dae1;--chrome:#eef0f3;--text:#1b2330;--muted:#5a6473;
--area-f:#f7f8fa;--area-s:#c3c9d2;--btn-f:#e8f0fe;--btn-s:#3b6fd8;--in-f:#ffffff;--in-s:#98a1ac;
--tx-f:#f3f4f6;--tx-s:#d5dae1;--ln-f:#ffffff;--ln-s:#3b6fd8;--img-f:#eef0f3;--img-s:#b8bfc9;
--danger:#d04545;--danger-f:#fdecec;--b1:#f2c46b;--b2:#e48a2c;--b3:#c2410c;--bt:#1b2330;--bt3:#ffffff}
@media (prefers-color-scheme: dark){svg{--bg:#14171c;--frame:#1a1e24;--frame-s:#2f3540;--chrome:#232830;
--text:#e7eaef;--muted:#a9b2bf;--area-f:#1f242c;--area-s:#3d4552;--btn-f:#172a4a;--btn-s:#6c9bff;
--in-f:#14171c;--in-s:#6f7884;--tx-f:#232830;--tx-s:#343b47;--ln-f:#14171c;--ln-s:#6c9bff;
--img-f:#232830;--img-s:#4a5260;--danger:#f07272;--danger-f:#3a1a1c;--b1:#c99a3c;--b2:#e48a2c;--b3:#f26b3a;
--bt:#14171c;--bt3:#14171c}}
.bg{fill:var(--bg)}
.frame{fill:var(--frame);stroke:var(--frame-s);stroke-width:1.2}
.chrome{fill:var(--chrome)}
.d1{fill:#ec6a5e}.d2{fill:#f4bf4f}.d3{fill:#61c554}
.urlbar{fill:var(--frame);stroke:var(--frame-s)}
.url{font:11px ui-monospace,SFMono-Regular,Menlo,monospace;fill:var(--muted)}
.title{font-size:24px;font-weight:700;fill:var(--text)}
.sub{font-size:13px;fill:var(--muted)}
.ft{font-size:15px;font-weight:700;fill:var(--text)}
.fs{font-size:12px;fill:var(--muted)}
.area{fill:var(--area-f);stroke:var(--area-s);stroke-width:1}
.al{font-size:10px;font-weight:600;fill:var(--muted);letter-spacing:.02em}
.note{font-size:11px;fill:var(--muted);font-style:italic}
.e-btn{fill:var(--btn-f);stroke:var(--btn-s);stroke-width:1.3}
.e-in{fill:var(--in-f);stroke:var(--in-s);stroke-width:1.1}
.e-tx{fill:var(--tx-f);stroke:var(--tx-s);stroke-width:1}
.e-ln{fill:var(--ln-f);stroke:var(--ln-s);stroke-width:1;stroke-dasharray:2 2}
.e-img{fill:var(--img-f);stroke:var(--img-s);stroke-width:1}
.e-area{fill:none;stroke:var(--area-s);stroke-width:1.2}
.danger{stroke:var(--danger);stroke-width:2;fill:var(--danger-f)}
.lbl{font-size:11px;fill:var(--text)}
.lbl-b{font-size:11px;font-weight:600;fill:var(--text)}
.key{font:9px ui-monospace,SFMono-Regular,Menlo,monospace;fill:var(--muted)}
.b1{fill:var(--b1)}.b2{fill:var(--b2)}.b3{fill:var(--b3)}
.bt{font-size:10px;font-weight:700;fill:var(--bt)}
"""
svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" '
       f'font-family="system-ui,-apple-system,Segoe UI,Roboto,sans-serif">\n'
       f'<title>ShopLab wireframes</title>\n<style>{style}</style>\n'
       f'<rect width="{W}" height="{H}" class="bg"/>\n' + "\n".join(bands) + "\n" + "\n".join(out) + "\n</svg>\n")
open(out_path, "w", encoding="utf-8").write(svg)
print(f"size {W}x{H}; drawn keys {len(drawn_keys)}; defined {len(DEFINED)}")
print("defined but not drawn:", missing)
print("drawn but not defined:", extra)
