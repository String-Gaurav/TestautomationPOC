// Smoke test for ShopLab's JSON API and the shared API helpers (playbook/api/).
import { test, expect, valueAt } from '../../api/fixtures';
import { seed } from '../../../poc/shoplab/seed.mjs';

const { email, password } = seed.users.shopper;

test.describe('smoke: ShopLab API', () => {
  test('login, add to cart, read the cart', async ({ api }) => {
    const token = await api.login(email, password);

    const added = await api.call('POST', '/api/cart/items', { token, body: { sku: 'TR2', quantity: 2 } });
    expect(added.status).toBe(201);

    const cart = await api.call('GET', '/api/cart', { token });
    expect(cart.status).toBe(200);
    expect(valueAt(cart.body, "$.items[?(@.sku=='TR2')].quantity")).toBe(2);
    expect(valueAt(cart.body, '$.items.length')).toBe(1);
    expect(valueAt(cart.body, '$.currency')).toBe('EUR');
  });

  test('the cart needs a token', async ({ api }) => {
    const res = await api.call('GET', '/api/cart');
    expect(res.status).toBe(401);
    expect(valueAt(res.body, '$.error')).toContain('Log in');
  });
});
