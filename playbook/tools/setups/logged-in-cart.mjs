// Setup for scan.mjs / verify-locators.mjs: logs in as the seed shopper, then adds
// City Walker and Day Pack to the cart via the UI (no ?seed preload). Lands on /cart.
export default async function loggedInCart(page, baseURL) {
  await page.goto(new URL('/login', baseURL).href);
  await page.fill('#email', 'shopper@shoplab.test');
  await page.fill('#password', 'shoplab-demo');
  await page.press('#password', 'Enter');
  await page.waitForURL('**/products');
  for (const name of ['City Walker', 'Day Pack']) {
    await page.locator('article', { hasText: name }).getByRole('button', { name: 'Add to cart' }).click();
  }
  await page.goto(new URL('/cart', baseURL).href);
}
