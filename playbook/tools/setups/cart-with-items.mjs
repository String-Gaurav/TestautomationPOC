// Setup for scan.mjs / verify-locators.mjs: loads ShopLab's demo cart (2 × Trail Runner 2).
export default async function cartWithItems(page, baseURL) {
  await page.goto(new URL('/cart?seed=demo', baseURL).href);
}
