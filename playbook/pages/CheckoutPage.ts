import { type Page, type Locator } from '@playwright/test';

/**
 * Page object for /checkout.
 * All locators come from playbook/locators/CheckoutPage.json (addedBy STORY-002).
 */
export class CheckoutPage {
  /** Checkout page H1 'Checkout'. */
  readonly checkoutHeading: Locator;
  /** Step indicator paragraph 'Step 1 of 4: Address'. */
  readonly checkoutStep: Locator;
  /** Header cart badge showing the number of items in the cart. */
  readonly cartBadge: Locator;

  constructor(readonly page: Page) {
    this.checkoutHeading = page.getByRole('heading', { name: 'Checkout', exact: true });
    this.checkoutStep = page.getByText('Step 1 of 4: Address', { exact: true });
    this.cartBadge = page.getByTestId('cart-count');
  }

  async goto() {
    await this.page.goto('/checkout');
  }
}
