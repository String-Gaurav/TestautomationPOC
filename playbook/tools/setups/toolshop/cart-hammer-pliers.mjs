// Setup for scan.mjs / verify-locators.mjs on Toolshop: guest cart with 1 × Hammer and 1 × Combination Pliers.
// Goes straight to the two product pages (fewer page loads than searching) and clicks Add to cart on each.
// Product ids are the site's seeded ids; if they change, pick any in-stock hammer and pliers.
const PRODUCTS = ['/product/01M9B2Q0M58SAJ7SZN79A8E7KH', '/product/01M9B2Q0KQ3QFW4TP49SJ561PD'];

export default async function cartHammerPliers(page, baseURL) {
  for (const [i, path] of PRODUCTS.entries()) {
    await page.goto(new URL(path, baseURL).href);
    const add = page.getByRole('button', { name: 'Add to cart', exact: true });
    await add.waitFor();
    await add.click();
    await page.getByTestId('cart-quantity').filter({ hasText: String(i + 1) }).waitFor({ timeout: 15000 });
  }
}
