import { test, expect } from '@playwright/test';
import { ProductsPage } from '../../pages/ProductsPage';
import { CartPage } from '../../pages/CartPage';
import { CheckoutPage } from '../../pages/CheckoutPage';
import { Header } from '../../pages/Header';
import { addBasketFromProducts, MAIN_BASKET } from './data';

// Each test gets a fresh browser context, so the localStorage cart starts empty.
test.describe('STORY-004 Proceed to checkout', () => {
  test('TC-008 Proceed to checkout opens Checkout step 1', async ({ page }) => {
    const products = new ProductsPage(page);
    const header = new Header(page);
    const cart = new CartPage(page);
    const checkout = new CheckoutPage(page);

    expect(await addBasketFromProducts(products, header, MAIN_BASKET)).toBe(3);
    await header.openCart();
    await expect(cart.pageHeading).toBeVisible();
    await cart.proceedToCheckout();

    await expect(page).toHaveURL(/\/checkout$/);
    await expect(checkout.stepIndicator).toHaveText('Step 1 of 4: Address');
  });

  test('TC-010 Header cart count stays 3 on Products, Cart and Checkout', async ({ page }) => {
    const products = new ProductsPage(page);
    const header = new Header(page);
    const cart = new CartPage(page);
    const checkout = new CheckoutPage(page);

    await addBasketFromProducts(products, header, MAIN_BASKET);
    await expect(header.cartCount, 'on Products').toHaveText('3');

    await header.openCart();
    await expect(cart.pageHeading).toBeVisible();
    await expect(header.cartCount, 'on Cart').toHaveText('3');

    await cart.proceedToCheckout();
    await expect(checkout.pageHeading).toBeVisible();
    await expect(header.cartCount, 'on Checkout').toHaveText('3');
  });
});
