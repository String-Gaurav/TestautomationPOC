import { expect, type Page } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { ProductsPage } from '../../pages/ProductsPage';
import { SHOPPER } from './data';

/**
 * Precondition helper: logs in as the seed shopper via the UI and waits for the
 * Products page. Each test starts with a fresh context, so the cart is empty.
 */
export async function loginAsShopper(page: Page): Promise<ProductsPage> {
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(SHOPPER.email, SHOPPER.password);
  const productsPage = new ProductsPage(page);
  await expect(productsPage.productsHeading).toBeVisible();
  return productsPage;
}

/**
 * Precondition helper: adds City Walker and Day Pack from the Products page,
 * waiting on the cart badge after each click so navigation never races the add.
 */
export async function addStoryProductsToCart(productsPage: ProductsPage): Promise<void> {
  await productsPage.addToCartCityWalker.click();
  await expect(productsPage.cartBadge).toHaveText('1');
  await productsPage.addToCartDayPack.click();
  await expect(productsPage.cartBadge).toHaveText('2');
}
