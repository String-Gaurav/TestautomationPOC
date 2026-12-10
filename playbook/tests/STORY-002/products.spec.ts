import { test, expect } from '@playwright/test';
import { CartPage } from '../../pages/CartPage';
import { loginAsShopper, addStoryProductsToCart } from './helpers';

test.describe('STORY-002 Products / cart badge', () => {
  test('TC-003 Adding City Walker and Day Pack sets the cart badge to 2', async ({ page }) => {
    const productsPage = await loginAsShopper(page);

    await productsPage.addToCartCityWalker.click();
    await productsPage.addToCartDayPack.click();

    await expect(productsPage.cartBadge).toHaveText('2');
  });

  test('TC-010 Adding only City Walker sets the cart badge to 1', async ({ page }) => {
    const productsPage = await loginAsShopper(page);

    await productsPage.addToCartCityWalker.click();

    await expect(productsPage.cartBadge).toHaveText('1');
  });

  test('TC-011 Cart badge still shows 2 after leaving the Cart page and returning to Products', async ({ page }) => {
    const productsPage = await loginAsShopper(page);
    await addStoryProductsToCart(productsPage);

    const cartPage = new CartPage(page);
    await cartPage.goto();
    await expect(cartPage.cartHeading).toBeVisible();

    await productsPage.goto();
    await expect(productsPage.productsHeading).toBeVisible();
    await expect(productsPage.cartBadge).toHaveText('2');
  });
});
