import { test, expect } from '@playwright/test';
import { HomePage } from '../../pages/toolshop/HomePage';
import { SearchResultsPage } from '../../pages/toolshop/SearchResultsPage';
import { ProductPage } from '../../pages/toolshop/ProductPage';
import { TERM_A, ADDED_TOAST_TEXT, searchFor, toCents, openFirstInStockResult } from './data';

// Each test runs in a fresh browser context (guest, empty cart).
test.describe('STORY-005 Hammer product page and add to cart', () => {
  test('TC-005 Opening a hammer result shows the same name and a price on the product page', async ({ page }) => {
    const home = new HomePage(page);
    const results = new SearchResultsPage(page);
    const product = new ProductPage(page);

    await home.goto();
    await searchFor(page, TERM_A);

    const card = results.firstInStockCard();
    await expect(card).toBeVisible();
    const cardName = (await results.nameIn(card).innerText()).trim();
    await expect(results.priceIn(card)).toHaveText(/^\s*\$\d+\.\d{2}\s*$/);
    const cardPriceCents = toCents(await results.priceIn(card).innerText());

    await card.click();

    await expect(page).toHaveURL(/^https?:\/\/[^/]+\/product\//);
    await expect(product.productName).toHaveText(cardName);
    // The product page shows the number without '$' (the '$' is a separate text node), so check the N.NN form
    // on the number and compare it with the card price in cents.
    await expect(product.unitPrice).toHaveText(/^\s*\d+\.\d{2}\s*$/);
    expect(toCents(await product.unitPrice.innerText())).toBe(cardPriceCents);
    await expect(product.addToCartButton).toBeEnabled();
  });

  test('TC-006 Adding the hammer to the cart shows the added-to-cart confirmation', async ({ page }) => {
    const home = new HomePage(page);
    const product = new ProductPage(page);

    await home.goto();
    await searchFor(page, TERM_A);
    await openFirstInStockResult(page);

    await expect(product.quantityInput).toHaveValue('1');
    await product.addToCart();

    await expect(product.addedToCartToast).toBeVisible();
    await expect(product.addedToCartToast).toHaveText(ADDED_TOAST_TEXT);
  });
});
