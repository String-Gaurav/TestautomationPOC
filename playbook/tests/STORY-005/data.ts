import { expect, type Page } from '@playwright/test';
import { Header } from '../../pages/toolshop/Header';
import { HomePage } from '../../pages/toolshop/HomePage';
import { SearchResultsPage } from '../../pages/toolshop/SearchResultsPage';
import { ProductPage } from '../../pages/toolshop/ProductPage';

// Test data from the story. Prices are NOT hard-coded: the live site's prices can change,
// so every expected amount is read from the screen at run time.
export const TERM_A = 'hammer';
export const TERM_B = 'pliers';
export const NO_MATCH_TERM = 'zzqxhammerless';
export const ADDED_TOAST_TEXT = 'Product added to shopping cart.';

/** '$12.58', '12.58' or '$1,234.50' -> whole cents (avoids float rounding when summing). */
export function toCents(text: string): number {
  const cleaned = text.replace(/[^0-9.]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) throw new Error(`Not a price: "${text}"`);
  return Math.round(parseFloat(cleaned) * 100);
}

export function pages(page: Page) {
  return {
    header: new Header(page),
    home: new HomePage(page),
    results: new SearchResultsPage(page),
    product: new ProductPage(page),
  };
}

/**
 * Runs a search from the home page and waits until the results have settled.
 * The caption updates before the result grid does, so we also retry until every
 * result card name contains the term (stale cards from the previous list are gone).
 * Only use this for terms that have matches; a no-match search must call home.search directly.
 */
export async function searchFor(page: Page, term: string) {
  const { home, results } = pages(page);
  // Let the home page's initial product list finish loading first; otherwise its late response
  // can overwrite the search results (seen live: caption "Searched for: hammer" over the full catalogue).
  await expect(home.productCard.first()).toBeVisible();
  await home.search(term);
  await expect(results.searchCaption).toHaveText(`Searched for: ${term}`);
  await expect
    .poll(async () => {
      const n = await results.resultCardName.allInnerTexts();
      return n.length > 0 && n.every(x => x.toLowerCase().includes(term.toLowerCase()));
    }, { message: `every result card name contains "${term}"` })
    .toBe(true);
}

export type PickedProduct = { name: string; priceCents: number };

/**
 * Clicks the first in-stock result card and returns the name and price shown on the product page.
 * Expects a search to have finished already.
 */
export async function openFirstInStockResult(page: Page): Promise<PickedProduct> {
  const { results, product } = pages(page);
  const card = results.firstInStockCard();
  await expect(card).toBeVisible();
  const cardName = (await results.nameIn(card).innerText()).trim();
  await card.click();
  await expect(page).toHaveURL(/\/product\//);
  await expect(product.productName).toHaveText(cardName);
  await expect(product.unitPrice).toHaveText(/^\s*\d+\.\d{2}\s*$/);
  const priceCents = toCents(await product.unitPrice.innerText());
  return { name: cardName, priceCents };
}

/** Clicks Add to cart (quantity left at 1), checks the toast and waits for the header count. */
export async function addToCartAndExpectCount(page: Page, expectedCount: number) {
  const { header, product } = pages(page);
  await expect(product.quantityInput).toHaveValue('1');
  await product.addToCart();
  await expect(product.addedToCartToast).toBeVisible();
  await expect(header.cartCount).toHaveText(String(expectedCount));
}

/**
 * The full story flow up to (not including) opening the cart:
 * search hammer -> add first in-stock -> back home -> search pliers -> add first in-stock.
 */
export async function addHammerAndPliers(page: Page): Promise<{ a: PickedProduct; b: PickedProduct }> {
  const { header, home } = pages(page);
  await home.goto();
  await searchFor(page, TERM_A);
  const a = await openFirstInStockResult(page);
  await addToCartAndExpectCount(page, 1);

  await header.goHome();
  await searchFor(page, TERM_B);
  const b = await openFirstInStockResult(page);
  await addToCartAndExpectCount(page, 2);
  return { a, b };
}
