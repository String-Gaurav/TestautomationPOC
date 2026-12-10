import { test, expect } from '@playwright/test';
import { CartPage } from '../../pages/CartPage';
import { loginAsShopper, addStoryProductsToCart } from './helpers';
import { PRODUCTS, ORDER_SUMMARY } from './data';

test.describe('STORY-002 Cart', () => {
  // Each test builds its own state: fresh context → empty cart → login → add both products.
  test.beforeEach(async ({ page }) => {
    const productsPage = await loginAsShopper(page);
    await addStoryProductsToCart(productsPage);
    const cartPage = new CartPage(page);
    await cartPage.goto();
    await expect(cartPage.cartHeading).toBeVisible();
  });

  test('TC-004 Cart lists both products with quantity 1 and correct order summary (VAT 19%)', async ({ page }) => {
    const cartPage = new CartPage(page);

    // Row text is "<name> <qty> <line total>"; the lone digit before the € amount is the qty.
    await expect(cartPage.cartRowCityWalker).toHaveText(/City Walker\s*1\s*€/);
    await expect(cartPage.cartRowDayPack).toHaveText(/Day Pack\s*1\s*€/);

    await expect(cartPage.orderSummaryHeading).toBeVisible();
    await expect(cartPage.summarySubtotal).toHaveText(ORDER_SUMMARY.subtotal);
    // Known bug CX9: the build computes VAT at 16% (€11.20 / €81.20) — a failure here is a real defect.
    await expect(cartPage.summaryVat).toHaveText(ORDER_SUMMARY.vat);
    await expect(cartPage.summaryTotal).toHaveText(ORDER_SUMMARY.total);
  });

  test("TC-012 Cart shows each product's own line price", async ({ page }) => {
    const cartPage = new CartPage(page);

    await expect(cartPage.cartRowCityWalker).toContainText(PRODUCTS.cityWalker.price);
    await expect(cartPage.cartRowDayPack).toContainText(PRODUCTS.dayPack.price);
  });

  test('TC-013 Cart contains exactly two product lines and no other seed products', async ({ page }) => {
    const cartPage = new CartPage(page);

    // Body rows only (excludes the header row), per the locator store guidance.
    await expect(cartPage.cartLineRow).toHaveCount(2);
    await expect(cartPage.cartRowCityWalker).toBeVisible();
    await expect(cartPage.cartRowDayPack).toBeVisible();
    await expect(cartPage.rowByName(PRODUCTS.trailRunner.name)).toHaveCount(0);
    await expect(cartPage.rowByName(PRODUCTS.rainJacket.name)).toHaveCount(0);
  });
});
