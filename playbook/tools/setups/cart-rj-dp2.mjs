// Setup for scan.mjs / verify-locators.mjs: fresh context, adds Rain Jacket ×1 and Day Pack ×2
// through the Products UI (no ?seed=demo), waits for header count 3, and leaves the page on /cart.
export default async function cartRjDp2(page, baseURL) {
  await page.goto(new URL('/products', baseURL).href);
  const count = page.getByTestId('cart-count');
  const add = name => page.getByRole('article').filter({ has: page.getByRole('heading', { name, exact: true }) })
    .getByRole('button', { name: 'Add to cart', exact: true }).click();
  await add('Rain Jacket');
  await page.waitForFunction(() => document.querySelector('[data-testid="cart-count"]')?.textContent.trim() === '1');
  await add('Day Pack');
  await page.waitForFunction(() => document.querySelector('[data-testid="cart-count"]')?.textContent.trim() === '2');
  await add('Day Pack');
  await page.waitForFunction(() => document.querySelector('[data-testid="cart-count"]')?.textContent.trim() === '3');
  void count;
  await page.goto(new URL('/cart', baseURL).href);
}
