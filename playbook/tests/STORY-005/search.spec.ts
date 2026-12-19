import { test, expect } from '@playwright/test';
import { HomePage } from '../../pages/toolshop/HomePage';
import { SearchResultsPage } from '../../pages/toolshop/SearchResultsPage';
import { SearchNoResultsPage } from '../../pages/toolshop/SearchNoResultsPage';
import { TERM_A, TERM_B, NO_MATCH_TERM, searchFor } from './data';

// Each test runs in a fresh browser context (guest, empty cart).
test.describe('STORY-005 Search for hammer and pliers', () => {
  test('TC-001 Searching for "hammer" shows only products whose name contains hammer', async ({ page }) => {
    const home = new HomePage(page);
    const results = new SearchResultsPage(page);

    await home.goto();
    await searchFor(page, TERM_A);

    await expect(results.searchCaption).toHaveText(`Searched for: ${TERM_A}`);
    await expect(results.resultCard.first()).toBeVisible();
    const names = await results.resultCardName.allInnerTexts();
    expect(names.length).toBeGreaterThanOrEqual(1);
    for (const name of names) {
      expect(name.toLowerCase(), `card "${name}"`).toContain(TERM_A);
    }
  });

  test('TC-002 Searching for a term with no matches shows no products', async ({ page }) => {
    const home = new HomePage(page);
    const results = new SearchResultsPage(page);
    const noResults = new SearchNoResultsPage(page);

    await home.goto();
    // Initial product list must be loaded before searching, so its response cannot overwrite the search.
    await expect(home.productCard.first()).toBeVisible();
    await home.search(NO_MATCH_TERM);

    await expect(noResults.searchCaption).toHaveText(`Searched for: ${NO_MATCH_TERM}`);
    await expect(noResults.noResultsMessage).toBeVisible();
    await expect(results.resultCard).toHaveCount(0);
  });

  test('TC-003 Searching for "pliers" shows only products whose name contains pliers', async ({ page }) => {
    const home = new HomePage(page);
    const results = new SearchResultsPage(page);

    await home.goto();
    await searchFor(page, TERM_B);

    await expect(results.searchCaption).toHaveText(`Searched for: ${TERM_B}`);
    await expect(results.resultCard.first()).toBeVisible();
    const names = await results.resultCardName.allInnerTexts();
    expect(names.length).toBeGreaterThanOrEqual(1);
    for (const name of names) {
      expect(name.toLowerCase(), `card "${name}"`).toContain(TERM_B);
    }
  });

  test('TC-004 A second search after the hammer search replaces the results with pliers', async ({ page }) => {
    const home = new HomePage(page);
    const results = new SearchResultsPage(page);

    await home.goto();
    await searchFor(page, TERM_A);
    await expect(results.resultCard.first()).toBeVisible();

    // fill() clears the old term before typing the new one; searchFor waits until the grid has settled.
    await searchFor(page, TERM_B);

    await expect(results.searchCaption).toHaveText(`Searched for: ${TERM_B}`);
    await expect(results.searchCaption).not.toHaveText(new RegExp(TERM_A));
    await expect(results.resultCard.first()).toBeVisible();

    const names = (await results.resultCardName.allInnerTexts()).map(n => n.toLowerCase());
    expect(names.length).toBeGreaterThanOrEqual(1);
    for (const name of names) {
      // every card contains "pliers", so no hammer-only card can remain (TC-004 expected result 4)
      expect(name, `card "${name}"`).toContain(TERM_B);
    }
  });
});
