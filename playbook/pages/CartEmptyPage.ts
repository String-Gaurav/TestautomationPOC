import { type Page, type Locator } from '@playwright/test';

// Empty state of /cart. Locators: playbook/locators/CartEmptyPage.json
// For "not shown" checks reuse CartPage (orderSummary, cartRow, proceedToCheckoutLink, emptyCartButton).
export class CartEmptyPage {
  readonly emptyCartMessage: Locator;

  constructor(readonly page: Page) {
    this.emptyCartMessage = page.getByText('Your cart is empty', { exact: true });
  }

  async goto() {
    await this.page.goto('/cart');
  }
}
