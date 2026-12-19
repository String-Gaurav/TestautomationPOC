import { type Page, type Locator } from '@playwright/test';

// Search results on '/'. Locators: playbook/locators/toolshop/SearchResultsPage.json
export class SearchResultsPage {
  readonly searchCaption: Locator;
  readonly searchTerm: Locator;
  readonly searchResultCount: Locator;
  readonly searchResults: Locator;
  readonly resultCard: Locator;
  readonly resultCardName: Locator;
  readonly resultCardPrice: Locator;
  /** Result cards without the 'Out of stock' label (HomePage.productCardOutOfStock). */
  readonly inStockResultCard: Locator;

  constructor(readonly page: Page) {
    this.searchCaption = page.getByRole('heading', { name: /^Searched for:/ });
    this.searchTerm = page.getByTestId('search-term');
    this.searchResultCount = page.getByText(/products? found for/);
    this.searchResults = page.getByTestId('search_completed');
    this.resultCard = page
      .getByTestId('search_completed')
      .getByRole('link')
      .filter({ has: page.getByTestId('product-name') });
    this.resultCardName = page.getByTestId('search_completed').getByRole('heading');
    this.resultCardPrice = page.getByTestId('search_completed').getByTestId('product-price');
    this.inStockResultCard = this.resultCard.filter({ hasNot: page.getByTestId('out-of-stock') });
  }

  firstInStockCard(): Locator {
    return this.inStockResultCard.first();
  }

  nameIn(card: Locator): Locator {
    return card.getByTestId('product-name');
  }

  priceIn(card: Locator): Locator {
    return card.getByTestId('product-price');
  }
}
