import { test, expect } from '@playwright/test';
import { CartPage } from '../../pages/CartPage';
import { CheckoutPage } from '../../pages/CheckoutPage';
import { loginAsShopper, addStoryProductsToCart } from './helpers';

test.describe('STORY-002 Checkout entry', () => {
  // Each test builds its own state: fresh context → empty cart → login → add both products → cart.
  test.beforeEach(async ({ page }) => {
    const productsPage = await loginAsShopper(page);
    await addStoryProductsToCart(productsPage);
    const cartPage = new CartPage(page);
    await cartPage.goto();
    await expect(cartPage.cartHeading).toBeVisible();
  });

  test('TC-005 Clicking Checkout opens the Checkout page at Step 1 of 4: Address', async ({ page }) => {
    const cartPage = new CartPage(page);
    // The checkout action on the Cart page is labelled 'Proceed to checkout'.
    await cartPage.checkoutButton.click();

    const checkoutPage = new CheckoutPage(page);
    await expect(page).toHaveURL(/\/checkout$/);
    await expect(checkoutPage.checkoutHeading).toBeVisible();
    // The locator itself targets the exact text 'Step 1 of 4: Address'.
    await expect(checkoutPage.checkoutStep).toBeVisible();
  });

  test('TC-014 Cart badge still shows 2 after opening Checkout Step 1', async ({ page }) => {
    const cartPage = new CartPage(page);
    await cartPage.checkoutButton.click();

    const checkoutPage = new CheckoutPage(page);
    await expect(checkoutPage.checkoutStep).toBeVisible();
    await expect(checkoutPage.cartBadge).toHaveText('2');
  });
});
