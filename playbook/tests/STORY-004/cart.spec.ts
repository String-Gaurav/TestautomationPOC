import { test, expect } from '@playwright/test';
import { ProductsPage } from '../../pages/ProductsPage';
import { CartPage } from '../../pages/CartPage';
import { CartEmptyPage } from '../../pages/CartEmptyPage';
import { Header } from '../../pages/Header';
import {
  addBasketFromProducts,
  MAIN_BASKET,
  MAIN_SUMMARY,
  CITY_WALKER_BASKET,
  CITY_WALKER_SUMMARY,
} from './data';

// Each test gets a fresh browser context, so the localStorage cart starts empty.
test.describe('STORY-004 Cart rows, order summary and empty cart', () => {
  test('TC-004 Cart shows one row per product with the right quantity and line total', async ({ page }) => {
    const products = new ProductsPage(page);
    const header = new Header(page);
    const cart = new CartPage(page);

    expect(await addBasketFromProducts(products, header, MAIN_BASKET)).toBe(3);
    await header.openCart();
    await expect(cart.pageHeading).toBeVisible();

    await expect(cart.cartRow).toHaveCount(2);
    await expect(cart.qtyIn(cart.rainJacketRow)).toHaveText('1');
    await expect(cart.lineTotalIn(cart.rainJacketRow)).toHaveText('€80.00');
    await expect(cart.qtyIn(cart.dayPackRow)).toHaveText('2');
    await expect(cart.lineTotalIn(cart.dayPackRow)).toHaveText('€60.00');
  });

  test('TC-005 Adding the same product twice merges into one row with a multiplied line total', async ({ page }) => {
    const products = new ProductsPage(page);
    const header = new Header(page);
    const cart = new CartPage(page);

    expect(await addBasketFromProducts(products, header, [{ name: 'Day Pack', qty: 2 }])).toBe(2);
    await header.openCart();
    await expect(cart.pageHeading).toBeVisible();

    await expect(cart.cartRow).toHaveCount(1);
    await expect(cart.dayPackRow, 'only one row is named Day Pack').toHaveCount(1);
    await expect(cart.qtyIn(cart.dayPackRow)).toHaveText('2');
    await expect(cart.lineTotalIn(cart.dayPackRow), '2 × €30.00, not €30.00').toHaveText('€60.00');
  });

  test('TC-006 Order summary shows subtotal, 19% VAT and total for the multi-product basket', async ({ page }) => {
    const products = new ProductsPage(page);
    const header = new Header(page);
    const cart = new CartPage(page);

    expect(await addBasketFromProducts(products, header, MAIN_BASKET)).toBe(3);
    await header.openCart();
    await expect(cart.orderSummary).toBeVisible();

    await expect(cart.subtotalAmount).toHaveText(MAIN_SUMMARY.subtotal);
    await expect(cart.vatLine).toContainText('VAT 19%');
    await expect(cart.vatAmount).toHaveText(MAIN_SUMMARY.vat);
    await expect(cart.totalAmount).toHaveText(MAIN_SUMMARY.total);
  });

  test('TC-007 VAT is 19% for a single cheap item (City Walker)', async ({ page }) => {
    const products = new ProductsPage(page);
    const header = new Header(page);
    const cart = new CartPage(page);

    expect(await addBasketFromProducts(products, header, CITY_WALKER_BASKET)).toBe(1);
    await header.openCart();
    await expect(cart.orderSummary).toBeVisible();

    await expect(cart.subtotalAmount).toHaveText(CITY_WALKER_SUMMARY.subtotal);
    await expect(cart.vatLine).toContainText('VAT 19%');
    await expect(cart.vatAmount).toHaveText(CITY_WALKER_SUMMARY.vat);
    await expect(cart.totalAmount).toHaveText(CITY_WALKER_SUMMARY.total);
  });

  test('TC-009 Empty cart in a fresh session shows the empty message and no summary', async ({ page }) => {
    const emptyCart = new CartEmptyPage(page);
    const cart = new CartPage(page);
    const header = new Header(page);

    // Open /cart directly: nothing added, no ?seed=demo.
    await emptyCart.goto();

    await expect(emptyCart.emptyCartMessage).toBeVisible();
    await expect(cart.cartRow).toHaveCount(0);
    await expect(header.cartCount).toHaveText('0');
    // Soft, so every "not shown" check is reported even if the first one fails.
    await expect.soft(cart.orderSummary, 'order summary must not be shown, not even with €0.00').toBeHidden();
    await expect.soft(cart.subtotalAmount, 'Subtotal must not be shown').toBeHidden();
    await expect.soft(cart.vatAmount, 'VAT 19% must not be shown').toBeHidden();
    await expect.soft(cart.totalAmount, 'Total must not be shown').toBeHidden();
    await expect.soft(cart.proceedToCheckoutLink, 'Proceed to checkout must not be shown').toBeHidden();
  });

  test('TC-011 Emptying a filled cart shows the empty state and resets the count to 0', async ({ page }) => {
    const products = new ProductsPage(page);
    const header = new Header(page);
    const cart = new CartPage(page);
    const emptyCart = new CartEmptyPage(page);

    expect(await addBasketFromProducts(products, header, MAIN_BASKET)).toBe(3);
    await header.openCart();
    await expect(cart.cartRow).toHaveCount(2);

    await cart.emptyCartButton.click();
    await expect(cart.emptyCartDialog).toBeVisible();
    await cart.confirmEmptyCartButton.click();

    await expect(emptyCart.emptyCartMessage).toBeVisible();
    await expect(cart.cartRow).toHaveCount(0);
    await expect(header.cartCount).toHaveText('0');
    await expect.soft(cart.orderSummary, 'order summary must not be shown').toBeHidden();
    await expect.soft(cart.subtotalAmount, 'Subtotal must not be shown').toBeHidden();
    await expect.soft(cart.vatAmount, 'VAT 19% must not be shown').toBeHidden();
    await expect.soft(cart.totalAmount, 'Total must not be shown').toBeHidden();
  });
});
