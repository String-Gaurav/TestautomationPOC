// Test data and small helpers for STORY-006 (Cart API).
import { expect, type Api } from '../../api/fixtures';
import { CartApi } from '../../api/clients/CartApi';
import { seed } from '../../../poc/shoplab/seed.mjs';

/** ShopLab demo user from seed.mjs (local demo values only). */
export const shopper = seed.users.shopper;

/** Logs in as the shopper (a new login = a new empty cart) and returns a cart client for that login. */
export async function loginAsShopper(api: Api): Promise<CartApi> {
  const token = await api.login(shopper.email, shopper.password); // asserts status 200
  return new CartApi(api, token);
}

/** Cleanup: empties the cart that the test filled. */
export async function emptyCart(cart: CartApi): Promise<void> {
  const res = await cart.empty();
  expect(res.status).toBe(204);
}
