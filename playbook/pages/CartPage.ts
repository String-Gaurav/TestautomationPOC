import { type Page, type Locator } from '@playwright/test';

/**
 * Page object for /cart.
 * All locators come from playbook/locators/CartPage.json (addedBy STORY-002).
 */
export class CartPage {
  /** Cart page H1 'Your cart'. */
  readonly cartHeading: Locator;
  /** Header cart badge showing the number of items in the cart. */
  readonly cartBadge: Locator;
  /** H2 'Order summary' in the summary panel. */
  readonly orderSummaryHeading: Locator;
  /** Subtotal amount in the order summary. */
  readonly summarySubtotal: Locator;
  /** VAT amount in the order summary. */
  readonly summaryVat: Locator;
  /** Total amount in the order summary. */
  readonly summaryTotal: Locator;
  /** Checkout action (labelled 'Proceed to checkout'); navigates to /checkout. */
  readonly checkoutButton: Locator;
  /** All table rows (header row + one per line item) — store `cartRow` primary. */
  readonly cartRow: Locator;
  /**
   * Body line-item rows only — store `cartRow` fallback, which the locator store
   * documents as the handle for the "exactly N product lines" assertion.
   */
  readonly cartLineRow: Locator;
  /** Cart line row for City Walker; contains the qty and line total cells. */
  readonly cartRowCityWalker: Locator;
  /** Cart line row for Day Pack; contains the qty and line total cells. */
  readonly cartRowDayPack: Locator;

  constructor(readonly page: Page) {
    this.cartHeading = page.getByRole('heading', { name: 'Your cart', exact: true });
    this.cartBadge = page.getByTestId('cart-count');
    this.orderSummaryHeading = page.getByRole('heading', { name: 'Order summary', exact: true });
    this.summarySubtotal = page.getByTestId('summary-subtotal');
    this.summaryVat = page.getByTestId('summary-vat');
    this.summaryTotal = page.getByTestId('summary-total');
    this.checkoutButton = page.getByRole('link', { name: 'Proceed to checkout', exact: true });
    this.cartRow = page.getByRole('row');
    this.cartLineRow = page.locator('tbody tr');
    this.cartRowCityWalker = page.getByRole('row', { name: 'City Walker' });
    this.cartRowDayPack = page.getByRole('row', { name: 'Day Pack' });
  }

  async goto() {
    await this.page.goto('/cart');
  }

  /** Row containing the given product name (store pattern for `cartRow`). */
  rowByName(name: string): Locator {
    return this.cartRow.filter({ hasText: name });
  }
}
