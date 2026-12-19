import { test, expect } from '@playwright/test';
import { ProductsPage } from '../../pages/ProductsPage';
import { Header } from '../../pages/Header';
import { PRODUCTS } from './data';

// Each test gets a fresh browser context, so the localStorage cart starts empty.
test.describe('STORY-004 Products and header cart count', () => {
  test('TC-001 Products page lists exactly 4 products with the right prices', async ({ page }) => {
    const products = new ProductsPage(page);
    await products.goto();
    await expect(products.pageHeading).toBeVisible();

    await expect(products.productCard).toHaveCount(4);
    // Each product is found by its name, not by its position.
    for (const p of PRODUCTS) {
      await expect(products.cardFor(p.name), `card for ${p.name}`).toHaveCount(1);
      await expect(products.nameIn(p.name)).toHaveText(p.name);
      await expect(products.priceFor(p.name), `price of ${p.name}`).toHaveText(p.price);
    }
  });

  test('TC-002 Adding Rain Jacket once and Day Pack twice makes the header count 3', async ({ page }) => {
    const products = new ProductsPage(page);
    const header = new Header(page);
    await products.goto();
    await expect(header.cartCount).toHaveText('0');

    await products.addToCart('Rain Jacket');
    await products.addToCart('Day Pack');
    await products.addToCart('Day Pack');

    await expect(header.cartCount).toHaveText('3');
  });

  test('TC-003 Header count goes up by one after every Add to cart click', async ({ page }) => {
    const products = new ProductsPage(page);
    const header = new Header(page);
    await products.goto();

    await expect(header.cartCount, 'before any click').toHaveText('0');

    await products.addToCart('Rain Jacket');
    await expect(header.cartCount, 'after Rain Jacket').toHaveText('1');
    await expect(products.addedToCartToast.last(), 'toast after Rain Jacket').toBeVisible();

    await products.addToCart('Day Pack');
    await expect(header.cartCount, 'after first Day Pack').toHaveText('2');
    await expect(products.addedToCartToast.last(), 'toast after first Day Pack').toBeVisible();

    // If a toast blocked this click, the count would not reach 3.
    await products.addToCart('Day Pack');
    await expect(header.cartCount, 'after second Day Pack').toHaveText('3');
    await expect(products.addedToCartToast.last(), 'toast after second Day Pack').toBeVisible();
  });
});
