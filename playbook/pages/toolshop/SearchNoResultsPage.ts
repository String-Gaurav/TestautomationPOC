import { type Page, type Locator } from '@playwright/test';

// Search with no matches on '/'. Locators: playbook/locators/toolshop/SearchNoResultsPage.json
export class SearchNoResultsPage {
  readonly searchCaption: Locator;
  readonly noResultsMessage: Locator;
  readonly searchResultCount: Locator;

  constructor(readonly page: Page) {
    this.searchCaption = page.getByRole('heading', { name: /^Searched for:/ });
    this.noResultsMessage = page.getByText('There are no products found.', { exact: true });
    this.searchResultCount = page.getByText(/products? found for/);
  }
}
