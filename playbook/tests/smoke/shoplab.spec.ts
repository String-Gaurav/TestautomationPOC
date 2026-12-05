import { test, expect } from '@playwright/test';

// Hand-written smoke checks, so CI has something to run before the agents add story tests.
// On ShopLab v1 all three pass. With the bug switches B01,CX9 the VAT and wrong-password tests fail.
test.describe('Smoke: ShopLab', () => {
  test('logging in as the demo shopper opens Products', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email', { exact: true }).fill('shopper@shoplab.test');
    await page.getByLabel('Password', { exact: true }).fill('shoplab-demo');
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
    await expect(page).toHaveURL(/\/products$/);
    await expect(page.getByRole('heading', { name: 'Products' })).toBeVisible();
  });

  test('a wrong password shows an error and stays on Login', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email', { exact: true }).fill('shopper@shoplab.test');
    await page.getByLabel('Password', { exact: true }).fill('wrong-password');
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
    await expect(page.getByRole('alert')).toHaveText('Wrong email or password');
    await expect(page).toHaveURL(/\/login/);
  });

  test('the cart total includes 19% VAT', async ({ page }) => {
    await page.goto('/cart?seed=demo'); // 2 × Trail Runner 2 at €50.00
    await expect(page.getByTestId('summary-subtotal')).toHaveText('€100.00');
    await expect(page.getByTestId('summary-vat')).toHaveText('€19.00');
    await expect(page.getByTestId('summary-total')).toHaveText('€119.00');
  });
});
