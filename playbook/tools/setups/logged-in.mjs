// Setup for scan.mjs / verify-locators.mjs: logs in as the seed shopper and lands on Products.
export default async function loggedIn(page, baseURL) {
  await page.goto(new URL('/login', baseURL).href);
  await page.fill('#email', 'shopper@shoplab.test');
  await page.fill('#password', 'shoplab-demo');
  await page.press('#password', 'Enter');
  await page.waitForURL('**/products');
}
