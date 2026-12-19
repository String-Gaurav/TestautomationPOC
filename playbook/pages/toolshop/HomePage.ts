import { type Page, type Locator } from '@playwright/test';

// Toolshop home page with the Search box. Locators: playbook/locators/toolshop/HomePage.json
export class HomePage {
  readonly searchInput: Locator;
  readonly searchButton: Locator;
  readonly searchResetButton: Locator;
  readonly productCard: Locator;
  readonly productCardName: Locator;
  readonly productCardPrice: Locator;
  readonly productCardOutOfStock: Locator;

  constructor(readonly page: Page) {
    this.searchInput = page.getByRole('textbox', { name: 'Search', exact: true });
    this.searchButton = page.getByRole('button', { name: 'Search', exact: true });
    this.searchResetButton = page.getByRole('button', { name: 'X', exact: true });
    this.productCard = page.getByRole('link').filter({ has: page.getByTestId('product-name') });
    this.productCardName = page
      .getByRole('link')
      .filter({ has: page.getByTestId('product-price') })
      .getByRole('heading');
    this.productCardPrice = page.getByTestId('product-price');
    this.productCardOutOfStock = page.getByTestId('out-of-stock');
  }

  async goto() {
    await this.page.goto('/');
  }

  /** Types the term (replacing any old one) and clicks Search. Search is client-side: the URL stays '/'. */
  async search(term: string) {
    await this.searchInput.fill(term);
    await this.searchButton.click();
  }
}
