// Setup for scan.mjs on Toolshop: lets you see the short-lived "Product added to shopping cart." toast.
// Both tools call page.goto(url) after the setup runs, so this wraps page.goto: on a /product/ page it
// clicks Add to cart and waits for the toast, so the scan runs while the toast is still visible.
export default async function addToCartToast(page) {
  const goto = page.goto.bind(page);
  page.goto = async (url, options) => {
    const res = await goto(url, options);
    if (new URL(page.url()).pathname.startsWith('/product/')) {
      await page.getByRole('button', { name: 'Add to cart', exact: true }).click();
      await page.getByText('Product added to shopping cart.').first().waitFor({ timeout: 10000 });
    }
    return res;
  };
}
