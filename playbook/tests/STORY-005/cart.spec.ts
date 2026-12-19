import { test, expect } from '@playwright/test';
import { Header } from '../../pages/toolshop/Header';
import { HomePage } from '../../pages/toolshop/HomePage';
import { CartPage } from '../../pages/toolshop/CartPage';
import {
  TERM_A,
  TERM_B,
  searchFor,
  openFirstInStockResult,
  addToCartAndExpectCount,
  addHammerAndPliers,
  toCents,
} from './data';

// Each test runs in a fresh browser context (guest, empty cart). Never proceeds past the Cart step.
test.describe('STORY-005 Cart count, cart lines and cart total', () => {
  test('TC-007 Header cart count goes from empty to 1 to 2 after adding hammer and pliers', async ({ page }) => {
    const header = new Header(page);
    const home = new HomePage(page);

    await home.goto();
    await expect(home.productCard.first()).toBeVisible();
    // Empty cart: the badge (and the cart link) are not rendered at all.
    await expect(header.cartCount).toHaveCount(0);
    await expect(header.cartLink).toHaveCount(0);

    await searchFor(page, TERM_A);
    await openFirstInStockResult(page);
    await addToCartAndExpectCount(page, 1);

    await header.goHome();
    await searchFor(page, TERM_B);
    await openFirstInStockResult(page);
    await addToCartAndExpectCount(page, 2);
  });

  test('TC-008 Cart lists the hammer and the pliers, each with quantity 1, its product-page price and line total', async ({ page }) => {
    const header = new Header(page);
    const cart = new CartPage(page);

    const { a, b } = await addHammerAndPliers(page);
    await header.openCart();

    await expect(page).toHaveURL(/\/checkout$/);
    await expect(cart.cartStep).toBeVisible();
    await expect(cart.proceedToCheckoutButton).toBeVisible();
    await expect(cart.cartLine).toHaveCount(2);

    for (const p of [a, b]) {
      const line = cart.lineFor(p.name);
      await expect(line, `cart line for "${p.name}"`).toHaveCount(1);
      await expect(cart.titleIn(line)).toHaveText(p.name);
      await expect(cart.quantityIn(line)).toHaveValue('1');
      await expect(cart.priceIn(line)).toHaveText(/\$\d+\.\d{2}/);
      expect(toCents(await cart.priceIn(line).innerText()), `price of "${p.name}"`).toBe(p.priceCents);
      await expect(cart.totalIn(line)).toHaveText(/\$\d+\.\d{2}/);
      expect(toCents(await cart.totalIn(line).innerText()), `line total of "${p.name}"`).toBe(p.priceCents * 1);
    }
  });

  test('TC-009 Cart Total equals the sum of the two line totals shown', async ({ page }) => {
    const header = new Header(page);
    const cart = new CartPage(page);

    const { a, b } = await addHammerAndPliers(page);
    await header.openCart();

    await expect(cart.cartLine).toHaveCount(2);
    const lineA = cart.lineFor(a.name);
    const lineB = cart.lineFor(b.name);
    await expect(cart.totalIn(lineA)).toHaveText(/\$\d+\.\d{2}/);
    await expect(cart.totalIn(lineB)).toHaveText(/\$\d+\.\d{2}/);
    await expect(cart.cartTotal).toHaveText(/^\s*\$\d+\.\d{2}\s*$/);

    const lineTotalA = toCents(await cart.totalIn(lineA).innerText());
    const lineTotalB = toCents(await cart.totalIn(lineB).innerText());
    const total = toCents(await cart.cartTotal.innerText());

    expect(total, 'cart Total = line total A + line total B').toBe(lineTotalA + lineTotalB);
    expect(total, 'cart Total = price A + price B from the product pages').toBe(a.priceCents + b.priceCents);
  });

  test('TC-010 Whole flow stays a guest visit and stops at the Cart step', async ({ page }) => {
    const header = new Header(page);
    const cart = new CartPage(page);

    await addHammerAndPliers(page);
    await header.openCart();

    await expect(page).toHaveURL(/\/checkout$/);
    await expect(header.signInLink).toBeVisible();
    // Cart step is current: its content (lines + Proceed button) is shown. Proceed is never clicked.
    await expect(cart.cartStep).toBeVisible();
    await expect(cart.cartLine).toHaveCount(2);
    await expect(cart.proceedToCheckoutButton).toBeVisible();
    // No sign-in, address or payment step content is displayed.
    await expect(cart.signInStepEmailInput).toBeHidden();
    await expect(cart.billingStreetInput).toBeHidden();
    await expect(cart.paymentMethodSelect).toBeHidden();
  });
});
