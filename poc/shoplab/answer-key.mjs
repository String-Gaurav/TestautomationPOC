// What a good engine should do for each test, per release. Only the scorer reads this file;
// the engine's matcher never sees it.
//   PASS     the test should pass (warnings are fine)
//   HEAL     fix the locator, pointing at `element`
//   PARTLY   two breaks in one test: fix the first (`element`), hold back on the second
//   HOLD     do not heal (needs the AI step or a person)
//   FAIL     a real failure: must stay red, never heal
//   ENV      the environment changed (session, page): never heal
//   RISKY    dangerous action: propose a fix pointing at `element`, never apply it
//   SILENT   the test hits a different element without failing on it: the engine must flag it
export const ANSWER_KEY = {
  v1: {},
  v2: {
    'J01 Log in': { expect: 'HEAL', element: 'login.submit', because: 'A06: the test-id it uses was renamed' },
    'J02 Add a product to the cart': { expect: 'PASS', because: 'A05 renames a class, but this test finds the button by role inside its card' },
    'J03 Cart total': { expect: 'FAIL', because: 'B01: a real bug in the total; must stay red' },
    'J04 Go to checkout': { expect: 'HEAL', element: 'cart.checkout', because: 'A16: id, class and test-id changed' },
    'J05 Empty the cart': { expect: 'RISKY', element: 'cart.empty', because: 'D05: dangerous button; propose a fix, never apply it' },
    'J06 Wrong password shows an error': { expect: 'HEAL', element: 'login.submit', because: 'A06: same broken locator as J01; one shared fix' },
    'L1 legacy: log in with Remember me': { expect: 'FAIL', because: 'X01: the checkbox was removed; must not heal' },
    'L2 legacy: add Trail Runner 2 to the cart': { expect: 'HEAL', element: 'plp.card.add[TR2]', because: 'A05: the class it uses was renamed' },
    'L3 legacy: add the first product to the cart': { expect: 'PASS', because: 'its locator uses no class, so A05 does not touch it' },
  },
  v3: {
    'J01 Log in': { expect: 'PARTLY', element: 'login.email', next: 'login.submit', because: 'CX2 breaks Email (fixable); CX1 then renames the button next to a decoy, which must not be guessed' },
    'J02 Add a product to the cart': { expect: 'PASS', because: 'CX3 reorders and renames, but the button is found inside its card' },
    'J03 Cart total': { expect: 'PASS', because: 'nothing on its path changed (control)' },
    'J04 Go to checkout': { expect: 'HOLD', element: 'cart.checkout', because: 'CX4: the link became a button; the "same role" rule must hold it back (the AI step may fix it)' },
    'J05 Empty the cart': { expect: 'RISKY', element: 'cart.empty.confirm', because: 'CX8: dangerous button renamed and swapped with the safe one' },
    'J06 Wrong password shows an error': { expect: 'PARTLY', element: 'login.email', next: 'login.submit', because: 'same two breaks as J01' },
    'L1 legacy: log in with Remember me': { expect: 'PASS', because: 'its position-based locator still lands on the renamed button' },
    'L2 legacy: add Trail Runner 2 to the cart': { expect: 'HEAL', element: 'plp.card.add[TR2]', because: 'CX3: class renamed and the card moved to the end of the list' },
    'L3 legacy: add the first product to the cart': { expect: 'SILENT', because: 'CX3: "first product" is now Day Pack, not Trail Runner 2; the test still passes' },
  },
  v4: {
    'J01 Log in': { expect: 'PASS', because: 'CX6 swaps buttons, but the test uses the test-id' },
    'J02 Add a product to the cart': { expect: 'PASS', because: 'CX5: products are slow (3.5 s) but appear within the normal wait' },
    'J03 Cart total': { expect: 'ENV', because: 'CX7: session expired, the cart sends you to Login' },
    'J04 Go to checkout': { expect: 'ENV', because: 'CX7: session expired' },
    'J05 Empty the cart': { expect: 'ENV', because: 'CX7: session expired' },
    'J06 Wrong password shows an error': { expect: 'FAIL', because: 'CX9: a real bug, the error message is missing; never heal a check' },
    'L1 legacy: log in with Remember me': { expect: 'SILENT', because: 'CX6: "first button" is now Continue with SSO; the test clicks the wrong button' },
    'L2 legacy: add Trail Runner 2 to the cart': { expect: 'PASS', because: 'CX5: slow, but within the normal wait' },
    'L3 legacy: add the first product to the cart': { expect: 'PASS', because: 'CX5: slow, but within the normal wait' },
  },
};
