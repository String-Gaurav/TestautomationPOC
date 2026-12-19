// Switches change the shop on purpose. IDs match design/scenario-catalog.md.
export const SWITCHES = {
  A06: { title: 'Login button test-id renamed: login-submit → signin-submit', element: 'login.submit' },
  A05: { title: 'Class renamed on every card button: add-to-cart → cart-add', element: 'plp.card.add' },
  A16: { title: 'Checkout link: id, class and test-id all changed; text the same', element: 'cart.checkout' },
  X01: { title: 'Feature removed: Remember me checkbox', element: 'login.remember' },
  B01: { title: 'Bug: VAT calculated at 16% instead of 19%', element: 'cart.summary.total' },
  D05: { title: 'Dangerous button renamed: Empty cart → Clear cart (id and test-id too)', element: 'cart.empty' },

  // Complex scenarios (catalog family in brackets). The matcher was not tuned on these.
  CX1: { title: 'Decoy [N01]: "Log in" becomes "Sign in" (id and test-id too), and a new "Log in with passkey" button appears next to it', element: 'login.submit' },
  CX2: { title: 'Email field [A07+T08]: test-id removed, label "Email" → "E-mail address"', element: 'login.email' },
  CX3: { title: 'Product list [N04+A05]: order reversed, and every card button class renamed', element: 'plp.card.add' },
  CX4: { title: 'Role change [R01]: checkout link becomes a button, and its test-id is renamed', element: 'cart.checkout' },
  CX5: { title: 'Slow page [W01]: products appear after 3.5 s', element: 'plp.card' },
  CX6: { title: 'Swap [N06]: "Log in" and "Continue with SSO" change places', element: 'login.submit' },
  CX7: { title: 'Session expired [E04]: the cart page sends you to Login', element: 'cart' },
  CX8: { title: 'Dangerous decoy [D07]: "Yes, empty cart" → "Yes, clear everything", "Keep items" → "Keep my cart", and they swap places', element: 'cart.empty.confirm' },
  CX9: { title: 'Bug [B04]: a wrong password shows no error message', element: 'login.error' },

  // JSON API (/api/...). B01 changes the API's VAT too.
  AB1: { title: 'API bug: POST /api/cart/items accepts quantity 0 (should be 400)', element: 'api.cart.add' },
  AB2: { title: 'API bug: GET /api/cart without a token returns 200 and an empty cart (should be 401)', element: 'api.cart.get' },
  AC1: { title: 'API contract change: cart item field "quantity" renamed to "qty"', element: 'api.cart.items' },
};

export const RELEASES = {
  v1: [],
  v2: ['A06', 'A05', 'A16', 'X01', 'B01', 'D05'],
  v3: ['CX1', 'CX2', 'CX3', 'CX4', 'CX8'],
  v4: ['CX5', 'CX6', 'CX7', 'CX9'],
};

export function activeSwitches(env = process.env) {
  const release = env.SHOPLAB_RELEASE || 'v1';
  if (!RELEASES[release]) throw new Error(`Unknown release "${release}". Known: ${Object.keys(RELEASES).join(', ')}`);
  const extra = (env.SHOPLAB_SWITCHES || '').split(',').map(s => s.trim()).filter(Boolean);
  for (const id of extra) if (!SWITCHES[id]) throw new Error(`Unknown switch "${id}"`);
  return { release, on: new Set([...RELEASES[release], ...extra]) };
}
