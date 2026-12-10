import { test, expect } from '@playwright/test';
import { LoginPage } from '../../pages/LoginPage';
import { ProductsPage } from '../../pages/ProductsPage';
import { SHOPPER, WRONG_PASSWORD, UNREGISTERED_EMAIL, LOGIN_ERROR_TEXT, PRODUCTS } from './data';

test.describe('STORY-002 Login', () => {
  test('TC-001 Wrong password shows error and keeps shopper on the Log in page', async ({ page }) => {
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(SHOPPER.email, WRONG_PASSWORD);

    // Known bug B01: the build may suppress this message — a failure here is a real defect.
    await expect(loginPage.loginError).toHaveText(LOGIN_ERROR_TEXT);
    await expect(page).toHaveURL(/\/login/);
    await expect(loginPage.loginHeading).toBeVisible();
    await expect(loginPage.loginButton).toBeVisible();
  });

  test('TC-002 Correct credentials take the shopper to the Products page', async ({ page }) => {
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(SHOPPER.email, SHOPPER.password);

    const productsPage = new ProductsPage(page);
    await expect(page).toHaveURL(/\/products$/);
    await expect(productsPage.productsHeading).toBeVisible();

    const cityWalker = productsPage.productCardByName(PRODUCTS.cityWalker.name);
    await expect(cityWalker).toBeVisible();
    await expect(cityWalker).toContainText(PRODUCTS.cityWalker.price);

    const dayPack = productsPage.productCardByName(PRODUCTS.dayPack.name);
    await expect(dayPack).toBeVisible();
    await expect(dayPack).toContainText(PRODUCTS.dayPack.price);
  });

  test('TC-006 Blank password is rejected and shopper stays on the Log in page', async ({ page }) => {
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(SHOPPER.email, '');

    // Login must not succeed: still on the Log in page with the form visible.
    await expect(page).toHaveURL(/\/login/);
    await expect(loginPage.loginHeading).toBeVisible();
    await expect(loginPage.emailInput).toBeVisible();
    await expect(loginPage.passwordInput).toBeVisible();
    await expect(loginPage.loginButton).toBeVisible();
  });

  test('TC-007 Unregistered email with any password is rejected and stays on the Log in page', async ({ page }) => {
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(UNREGISTERED_EMAIL, SHOPPER.password);

    // Known bug B01: the build may suppress this message — a failure here is a real defect.
    await expect(loginPage.loginError).toHaveText(LOGIN_ERROR_TEXT);
    await expect(page).toHaveURL(/\/login/);
    await expect(loginPage.loginHeading).toBeVisible();
    await expect(loginPage.loginButton).toBeVisible();
  });

  test('TC-008 Empty email and password are rejected and shopper stays on the Log in page', async ({ page }) => {
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login('', '');

    // Login must not succeed: still on the Log in page with the form visible.
    await expect(page).toHaveURL(/\/login/);
    await expect(loginPage.loginHeading).toBeVisible();
    await expect(loginPage.emailInput).toBeVisible();
    await expect(loginPage.passwordInput).toBeVisible();
    await expect(loginPage.loginButton).toBeVisible();
  });

  test('TC-009 After login the Products page lists all four seed products with their prices', async ({ page }) => {
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(SHOPPER.email, SHOPPER.password);

    const productsPage = new ProductsPage(page);
    await expect(page).toHaveURL(/\/products$/);
    await expect(productsPage.productsHeading).toBeVisible();

    for (const product of Object.values(PRODUCTS)) {
      const card = productsPage.productCardByName(product.name);
      await expect(card).toBeVisible();
      await expect(card).toContainText(product.price);
    }
  });
});
