// Old hand-written tests in a "recorded" style: XPath, CSS paths and classes.
// This is Door 2 ("bring your tests"): the only change was the import line.
import { test, expect } from '../../engine/fixture';
import { seed } from '../../shoplab/seed.mjs';

test('L1 legacy: log in with Remember me', async ({ page, act }) => {
  await page.goto('/login');
  await act.fill(page.locator('#email'), seed.users.shopper.email);
  await act.fill(page.locator('#password'), seed.users.shopper.password);
  await act.check(page.locator("//input[@id='remember']"));
  await act.click(page.locator('form > div.form-actions > button:nth-child(1)'));
  await expect(page.locator('#account-menu')).toBeVisible();
});

// Written when Trail Runner 2 was the first product: picks it by position.
test('L3 legacy: add the first product to the cart', async ({ page, act }) => {
  await page.goto('/products');
  await act.click(page.locator('article button').first());
  await expect(page.locator('.badge')).toHaveText('1');
});

test('L2 legacy: add Trail Runner 2 to the cart', async ({ page, act }) => {
  await page.goto('/products');
  await act.click(page.locator('.product-card:has(h3:text-is("Trail Runner 2")) .add-to-cart'));
  await expect(page.locator('.badge')).toHaveText('1');
});
