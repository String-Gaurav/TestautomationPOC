// STORY-006: Cart API: add items and get the right total.
// One test per test case in playbook/runs/STORY-006/test-cases.json.
// User checks (UC-n) are copied exactly as written and marked with a "// UC-n" comment.
// Every test logs in itself (new login = new empty cart) and never shares a token.
import { test, expect, valueAt, query } from '../../api/fixtures';
import { CartApi } from '../../api/clients/CartApi';
import { shopper, loginAsShopper, emptyCart } from './data';

test.describe('STORY-006 Cart API: add items and get the right total', () => {
  // The cart of the shopper this test logged in as. Emptied after every test, even when an assertion failed.
  let cart: CartApi | undefined;

  test.afterEach(async () => {
    if (cart) await emptyCart(cart);
    cart = undefined;
  });
  test('TC-001 Adding 2 × TR2 with a valid token returns 201 and the whole updated cart', async ({ api }) => {
    cart = await loginAsShopper(api);

    const add = await cart.addItem('TR2', 2);
    expect(add.status).toBe(201); // UC-1
    expect(valueAt(add.body, "$.items[?(@.sku=='TR2')].quantity")).toBe(2); // UC-2
    expect(valueAt(add.body, '$.items.length')).toBe(1);
    expect(query(add.body, '$.itemCount').length).toBeGreaterThan(0);
    expect(query(add.body, '$.subtotal').length).toBeGreaterThan(0);
    expect(query(add.body, '$.vatRate').length).toBeGreaterThan(0);
    expect(query(add.body, '$.vat').length).toBeGreaterThan(0);
    expect(query(add.body, '$.total').length).toBeGreaterThan(0);
    expect(query(add.body, '$.currency').length).toBeGreaterThan(0);
  });

  test('TC-002 2 × TR2 gives subtotal 100.00, VAT 19.00 and total 119.00 in the POST reply and the next GET', async ({ api }) => {
    cart = await loginAsShopper(api);

    const add = await cart.addItem('TR2', 2);
    expect(add.status).toBe(201); // UC-1
    expect(valueAt(add.body, "$.items[?(@.sku=='TR2')].quantity")).toBe(2); // UC-2
    expect(valueAt(add.body, '$.total')).toBe(119); // UC-3
    expect(valueAt(add.body, '$.currency')).toBe('EUR'); // UC-5
    expect(valueAt(add.body, "$.items[?(@.sku=='TR2')].name")).toBe('Trail Runner 2');
    expect(valueAt(add.body, "$.items[?(@.sku=='TR2')].price")).toBe(50);
    expect(valueAt(add.body, "$.items[?(@.sku=='TR2')].lineTotal")).toBe(100);
    expect(valueAt(add.body, '$.subtotal')).toBe(100);
    expect(valueAt(add.body, '$.vatRate')).toBe(0.19);
    expect(valueAt(add.body, '$.vat')).toBe(19);
    expect(valueAt(add.body, '$.itemCount')).toBe(2);

    const read = await cart.get();
    expect(read.status).toBe(200);
    expect(valueAt(read.body, "$.items[?(@.sku=='TR2')].quantity")).toBe(2); // UC-2
    expect(valueAt(read.body, '$.total')).toBe(119); // UC-3
    expect(valueAt(read.body, '$.currency')).toBe('EUR'); // UC-5
    expect(valueAt(read.body, '$.items.length')).toBe(1);
    expect(valueAt(read.body, "$.items[?(@.sku=='TR2')].lineTotal")).toBe(100);
    expect(valueAt(read.body, "$.items[?(@.sku=='TR2')].name")).toBe('Trail Runner 2');
    expect(valueAt(read.body, "$.items[?(@.sku=='TR2')].price")).toBe(50);
    expect(valueAt(read.body, '$.subtotal')).toBe(100);
    expect(valueAt(read.body, '$.vatRate')).toBe(0.19);
    expect(valueAt(read.body, '$.vat')).toBe(19);
    expect(valueAt(read.body, '$.itemCount')).toBe(2);
  });

  test('TC-003 1 × TR2 + 3 × CW1 gives subtotal 170.00, VAT 32.30 and total 202.30', async ({ api }) => {
    cart = await loginAsShopper(api);

    const addTr = await cart.addItem('TR2', 1);
    expect(addTr.status).toBe(201);
    expect(valueAt(addTr.body, '$.subtotal')).toBe(50);
    expect(valueAt(addTr.body, '$.vat')).toBe(9.5);
    expect(valueAt(addTr.body, '$.total')).toBe(59.5);

    const addCw = await cart.addItem('CW1', 3);
    expect(addCw.status).toBe(201);
    expect(valueAt(addCw.body, '$.items.length')).toBe(2);
    expect(valueAt(addCw.body, "$.items[?(@.sku=='CW1')].lineTotal")).toBe(120);
    expect(valueAt(addCw.body, "$.items[?(@.sku=='TR2')].quantity")).toBe(1);
    expect(valueAt(addCw.body, "$.items[?(@.sku=='TR2')].lineTotal")).toBe(50);
    expect(valueAt(addCw.body, "$.items[?(@.sku=='CW1')].name")).toBe('City Walker');
    expect(valueAt(addCw.body, "$.items[?(@.sku=='CW1')].price")).toBe(40);
    expect(valueAt(addCw.body, "$.items[?(@.sku=='CW1')].quantity")).toBe(3);
    expect(valueAt(addCw.body, '$.subtotal')).toBe(170);
    expect(valueAt(addCw.body, '$.vatRate')).toBe(0.19);
    expect(valueAt(addCw.body, '$.vat')).toBe(32.3);
    expect(valueAt(addCw.body, '$.total')).toBe(202.3);
    expect(valueAt(addCw.body, '$.itemCount')).toBe(4);

    const read = await cart.get();
    expect(read.status).toBe(200);
    expect(valueAt(read.body, '$.items.length')).toBe(2);
    expect(valueAt(read.body, "$.items[?(@.sku=='TR2')].quantity")).toBe(1);
    expect(valueAt(read.body, "$.items[?(@.sku=='TR2')].lineTotal")).toBe(50);
    expect(valueAt(read.body, "$.items[?(@.sku=='CW1')].name")).toBe('City Walker');
    expect(valueAt(read.body, "$.items[?(@.sku=='CW1')].price")).toBe(40);
    expect(valueAt(read.body, "$.items[?(@.sku=='CW1')].quantity")).toBe(3);
    expect(valueAt(read.body, "$.items[?(@.sku=='CW1')].lineTotal")).toBe(120);
    expect(valueAt(read.body, '$.subtotal')).toBe(170);
    expect(valueAt(read.body, '$.vatRate')).toBe(0.19);
    expect(valueAt(read.body, '$.vat')).toBe(32.3);
    expect(valueAt(read.body, '$.total')).toBe(202.3);
    expect(valueAt(read.body, '$.itemCount')).toBe(4);
  });

  test('TC-004 A new cart is empty: no items, subtotal 0, VAT 0, total 0', async ({ api }) => {
    cart = await loginAsShopper(api);

    const read = await cart.get();
    expect(read.status).toBe(200);
    expect(valueAt(read.body, '$.items.length')).toBe(0);
    expect(valueAt(read.body, '$.itemCount')).toBe(0);
    expect(valueAt(read.body, '$.subtotal')).toBe(0);
    expect(valueAt(read.body, '$.vatRate')).toBe(0.19);
    expect(valueAt(read.body, '$.vat')).toBe(0);
    expect(valueAt(read.body, '$.total')).toBe(0);
  });

  test('TC-005 VAT is rounded to 2 decimals: 1 × CW1 + 1 × DP4 gives VAT 13.30 and total 83.30', async ({ api }) => {
    cart = await loginAsShopper(api);

    // toBe (not toBeCloseTo): the case asks for exact 2-decimal values with no floating-point tail.
    const addCw = await cart.addItem('CW1', 1);
    expect(addCw.status).toBe(201);
    expect(valueAt(addCw.body, '$.subtotal')).toBe(40);
    expect(valueAt(addCw.body, '$.vat')).toBe(7.6);
    expect(valueAt(addCw.body, '$.total')).toBe(47.6);

    const addDp = await cart.addItem('DP4', 1);
    expect(addDp.status).toBe(201);
    expect(valueAt(addDp.body, '$.subtotal')).toBe(70);
    expect(valueAt(addDp.body, '$.vat')).toBe(13.3);
    expect(valueAt(addDp.body, '$.total')).toBe(83.3);

    const read = await cart.get();
    expect(read.status).toBe(200);
    expect(valueAt(read.body, '$.subtotal')).toBe(70);
    expect(valueAt(read.body, '$.vatRate')).toBe(0.19);
    expect(valueAt(read.body, '$.vat')).toBe(13.3);
    expect(valueAt(read.body, '$.total')).toBe(83.3);
  });

  test('TC-006 Boundary quantities 1 and 99 are accepted (1 × TR2, 99 × DP4 → total 3593.80)', async ({ api }) => {
    cart = await loginAsShopper(api);

    const addLow = await cart.addItem('TR2', 1);
    expect(addLow.status).toBe(201); // UC-1
    expect(valueAt(addLow.body, "$.items[?(@.sku=='TR2')].quantity")).toBe(1);

    const addHigh = await cart.addItem('DP4', 99);
    expect(addHigh.status).toBe(201); // UC-1
    expect(valueAt(addHigh.body, "$.items[?(@.sku=='DP4')].quantity")).toBe(99);

    const read = await cart.get();
    expect(read.status).toBe(200);
    expect(valueAt(read.body, '$.items.length')).toBe(2);
    expect(valueAt(read.body, "$.items[?(@.sku=='TR2')].quantity")).toBe(1);
    expect(valueAt(read.body, "$.items[?(@.sku=='DP4')].quantity")).toBe(99);
    expect(valueAt(read.body, "$.items[?(@.sku=='DP4')].lineTotal")).toBe(2970);
    expect(valueAt(read.body, '$.subtotal')).toBe(3020);
    expect(valueAt(read.body, '$.vat')).toBe(573.8);
    expect(valueAt(read.body, '$.total')).toBe(3593.8);
    expect(valueAt(read.body, '$.itemCount')).toBe(100);
  });

  test('TC-007 Unknown sku XX9 is refused with 404 and the cart stays empty', async ({ api }) => {
    cart = await loginAsShopper(api);

    const add = await cart.addItem('XX9', 1);
    expect(add.status).toBe(404);
    expect(typeof valueAt(add.body, '$.error')).toBe('string');
    expect(query(add.body, '$.items').length).toBe(0);

    const read = await cart.get();
    expect(read.status).toBe(200);
    expect(valueAt(read.body, '$.items.length')).toBe(0);
    expect(valueAt(read.body, '$.total')).toBe(0);
  });

  test('TC-008 Quantity 0 is refused with 400 and the cart keeps 2 × TR2 at total 119.00', async ({ api }) => {
    cart = await loginAsShopper(api);

    const add = await cart.addItem('TR2', 2);
    expect(add.status).toBe(201);

    const bad = await cart.addItem('TR2', 0);
    expect(bad.status).toBe(400); // UC-4
    expect(typeof valueAt(bad.body, '$.error')).toBe('string');
    expect(query(bad.body, '$.items').length).toBe(0);

    const read = await cart.get();
    expect(read.status).toBe(200);
    expect(valueAt(read.body, '$.items.length')).toBe(1);
    expect(valueAt(read.body, "$.items[?(@.sku=='TR2')].quantity")).toBe(2);
    expect(valueAt(read.body, '$.subtotal')).toBe(100);
    expect(valueAt(read.body, '$.vat')).toBe(19);
    expect(valueAt(read.body, '$.total')).toBe(119);
  });

  test('TC-009 Quantity 0 on a new sku (CW1) is refused with 400 and CW1 does not appear in the cart', async ({ api }) => {
    cart = await loginAsShopper(api);

    const add = await cart.addItem('TR2', 1);
    expect(add.status).toBe(201);

    const bad = await cart.addItem('CW1', 0);
    expect(bad.status).toBe(400); // UC-4
    expect(typeof valueAt(bad.body, '$.error')).toBe('string');

    const read = await cart.get();
    expect(read.status).toBe(200);
    expect(valueAt(read.body, '$.items.length')).toBe(1);
    expect(query(read.body, "$.items[?(@.sku=='CW1')]").length).toBe(0);
    expect(valueAt(read.body, "$.items[?(@.sku=='TR2')].quantity")).toBe(1);
    expect(valueAt(read.body, '$.total')).toBe(59.5);
  });

  test('TC-010 Negative quantity (-1) is refused with 400 and the cart is unchanged', async ({ api }) => {
    cart = await loginAsShopper(api);

    const add = await cart.addItem('TR2', 1);
    expect(add.status).toBe(201);

    const bad = await cart.addItem('CW1', -1);
    expect(bad.status).toBe(400);
    expect(typeof valueAt(bad.body, '$.error')).toBe('string');

    const read = await cart.get();
    expect(read.status).toBe(200);
    expect(valueAt(read.body, '$.items.length')).toBe(1);
    expect(query(read.body, "$.items[?(@.sku=='CW1')]").length).toBe(0);
    expect(valueAt(read.body, '$.subtotal')).toBe(50);
    expect(valueAt(read.body, '$.vat')).toBe(9.5);
    expect(valueAt(read.body, '$.total')).toBe(59.5);
  });

  test('TC-011 Reading the cart without a token returns 401 and no cart data', async ({ api }) => {
    const anonCart = new CartApi(api); // no token

    const read = await anonCart.get();
    expect(read.status).toBe(401);
    expect(typeof valueAt(read.body, '$.error')).toBe('string');
    expect(query(read.body, '$.items').length).toBe(0);
    expect(query(read.body, '$.subtotal').length).toBe(0);
    expect(query(read.body, '$.total').length).toBe(0);
  });

  test('TC-012 Reading the cart with an unknown token (Bearer bogus) returns 401', async ({ api }) => {
    const anonCart = new CartApi(api); // no real token; the header below is sent as is

    const read = await anonCart.get({ Authorization: 'Bearer bogus' });
    expect(read.status).toBe(401);
    expect(typeof valueAt(read.body, '$.error')).toBe('string');
    expect(query(read.body, '$.items').length).toBe(0);
    expect(query(read.body, '$.total').length).toBe(0);
  });

  test('TC-013 A real token sent without the word "Bearer" is refused with 401', async ({ api }) => {
    const token = await api.login(shopper.email, shopper.password); // asserts status 200
    const anonCart = new CartApi(api); // no token option: the header is set by hand, without "Bearer "

    const read = await anonCart.get({ Authorization: token });
    expect(read.status).toBe(401);
    expect(typeof valueAt(read.body, '$.error')).toBe('string');
    expect(query(read.body, '$.items').length).toBe(0);
  });

  test('TC-014 Adding to the cart without a token returns 401', async ({ api }) => {
    const anonCart = new CartApi(api); // no token

    const add = await anonCart.addItem('TR2', 1);
    expect(add.status).toBe(401);
    expect(typeof valueAt(add.body, '$.error')).toBe('string');
    expect(query(add.body, '$.items').length).toBe(0);
  });

  test('TC-015 Quantity 100 is refused with 400 and the cart is unchanged', async ({ api }) => {
    cart = await loginAsShopper(api);

    const add = await cart.addItem('TR2', 1);
    expect(add.status).toBe(201);

    const bad = await cart.addItem('CW1', 100);
    expect(bad.status).toBe(400);
    expect(typeof valueAt(bad.body, '$.error')).toBe('string');

    const read = await cart.get();
    expect(read.status).toBe(200);
    expect(valueAt(read.body, '$.items.length')).toBe(1);
    expect(query(read.body, "$.items[?(@.sku=='CW1')]").length).toBe(0);
    expect(valueAt(read.body, '$.total')).toBe(59.5);
  });

  test('TC-016 Decimal quantity 1.5 is refused with 400 and the cart is unchanged', async ({ api }) => {
    cart = await loginAsShopper(api);

    const add = await cart.addItem('TR2', 1);
    expect(add.status).toBe(201);

    const bad = await cart.addItem('CW1', 1.5);
    expect(bad.status).toBe(400);
    expect(typeof valueAt(bad.body, '$.error')).toBe('string');

    const read = await cart.get();
    expect(read.status).toBe(200);
    expect(valueAt(read.body, '$.items.length')).toBe(1);
    expect(query(read.body, "$.items[?(@.sku=='CW1')]").length).toBe(0);
    expect(valueAt(read.body, '$.total')).toBe(59.5);
  });

  test('TC-017 Quantity sent as the text "2" is refused with 400 and the cart is unchanged', async ({ api }) => {
    cart = await loginAsShopper(api);

    const add = await cart.addItem('TR2', 1);
    expect(add.status).toBe(201);

    const bad = await cart.addItem('CW1', '2');
    expect(bad.status).toBe(400);
    expect(typeof valueAt(bad.body, '$.error')).toBe('string');

    const read = await cart.get();
    expect(read.status).toBe(200);
    expect(valueAt(read.body, '$.items.length')).toBe(1);
    expect(query(read.body, "$.items[?(@.sku=='CW1')]").length).toBe(0);
    expect(valueAt(read.body, '$.total')).toBe(59.5);
  });

  test('TC-018 Missing or null quantity is refused with 400', async ({ api }) => {
    cart = await loginAsShopper(api);

    const missing = await cart.addItemBody({ sku: 'TR2' });
    expect(missing.status).toBe(400);
    expect(typeof valueAt(missing.body, '$.error')).toBe('string');

    const nullQty = await cart.addItem('TR2', null);
    expect(nullQty.status).toBe(400);
    expect(typeof valueAt(nullQty.body, '$.error')).toBe('string');

    const read = await cart.get();
    expect(read.status).toBe(200);
    expect(valueAt(read.body, '$.items.length')).toBe(0);
    expect(valueAt(read.body, '$.total')).toBe(0);
  });

  test('TC-019 The cart reports currency EUR when empty, after an add and on read', async ({ api }) => {
    cart = await loginAsShopper(api);

    const empty = await cart.get();
    expect(empty.status).toBe(200);
    expect(valueAt(empty.body, '$.currency')).toBe('EUR'); // UC-5

    const add = await cart.addItem('RJ3', 1);
    expect(add.status).toBe(201);
    expect(valueAt(add.body, '$.currency')).toBe('EUR'); // UC-5
    expect(valueAt(add.body, '$.total')).toBe(95.2);

    const read = await cart.get();
    expect(read.status).toBe(200);
    expect(valueAt(read.body, '$.currency')).toBe('EUR'); // UC-5
    expect(valueAt(read.body, '$.subtotal')).toBe(80);
    expect(valueAt(read.body, '$.vat')).toBe(15.2);
    expect(valueAt(read.body, '$.total')).toBe(95.2);
  });

  test('TC-020 Adding TR2 twice (1 + 1) gives one TR2 line with quantity 2 and total 119.00', async ({ api }) => {
    cart = await loginAsShopper(api);

    const first = await cart.addItem('TR2', 1);
    expect(first.status).toBe(201);
    expect(valueAt(first.body, "$.items[?(@.sku=='TR2')].quantity")).toBe(1);

    const second = await cart.addItem('TR2', 1);
    expect(second.status).toBe(201);
    expect(valueAt(second.body, '$.items.length')).toBe(1);
    expect(valueAt(second.body, "$.items[?(@.sku=='TR2')].quantity")).toBe(2);
    expect(valueAt(second.body, "$.items[?(@.sku=='TR2')].lineTotal")).toBe(100);
    expect(valueAt(second.body, '$.total')).toBe(119);

    const read = await cart.get();
    expect(read.status).toBe(200);
    expect(valueAt(read.body, '$.items.length')).toBe(1);
    expect(valueAt(read.body, "$.items[?(@.sku=='TR2')].quantity")).toBe(2);
    expect(valueAt(read.body, "$.items[?(@.sku=='TR2')].lineTotal")).toBe(100);
    expect(valueAt(read.body, '$.subtotal')).toBe(100);
    expect(valueAt(read.body, '$.vat')).toBe(19);
    expect(valueAt(read.body, '$.total')).toBe(119);
    expect(valueAt(read.body, '$.itemCount')).toBe(2);
  });

  test('TC-021 The 1–99 limit is per request: 50 × TR2 then 49 × TR2 merge into one line of 99', async ({ api }) => {
    cart = await loginAsShopper(api);

    const first = await cart.addItem('TR2', 50);
    expect(first.status).toBe(201);

    const second = await cart.addItem('TR2', 49);
    expect(second.status).toBe(201);
    expect(valueAt(second.body, "$.items[?(@.sku=='TR2')].quantity")).toBe(99);

    const read = await cart.get();
    expect(read.status).toBe(200);
    expect(valueAt(read.body, '$.items.length')).toBe(1);
    expect(valueAt(read.body, "$.items[?(@.sku=='TR2')].quantity")).toBe(99);
    expect(valueAt(read.body, "$.items[?(@.sku=='TR2')].lineTotal")).toBe(4950);
    expect(valueAt(read.body, '$.subtotal')).toBe(4950);
    expect(valueAt(read.body, '$.vat')).toBe(940.5);
    expect(valueAt(read.body, '$.total')).toBe(5890.5);
  });
});
