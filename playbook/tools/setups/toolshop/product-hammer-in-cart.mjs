// Setup for scan.mjs / verify-locators.mjs on Toolshop: guest cart with 1 × Hammer,
// so the header cart link and count are shown (they are hidden while the cart is empty).
export default async function productHammerInCart(page, baseURL) {
  await page.goto(new URL('/product/01M9B2Q0M58SAJ7SZN79A8E7KH', baseURL).href);
  await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
  await page.getByTestId('cart-quantity').filter({ hasText: '1' }).waitFor({ timeout: 15000 });
}
