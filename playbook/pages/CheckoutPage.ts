import { type Page, type Locator } from '@playwright/test';

// Locators: playbook/locators/CheckoutPage.json
export class CheckoutPage {
  readonly pageHeading: Locator;
  readonly stepIndicator: Locator;

  constructor(readonly page: Page) {
    this.pageHeading = page.getByRole('heading', { name: 'Checkout', exact: true });
    this.stepIndicator = page.getByText('Step 1 of 4: Address', { exact: true });
  }

  async goto() {
    await this.page.goto('/checkout');
  }
}
