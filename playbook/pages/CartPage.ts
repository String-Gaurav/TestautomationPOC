import { type Page, type Locator } from '@playwright/test';

// Locators: playbook/locators/CartPage.json
export class CartPage {
  readonly pageHeading: Locator;
  readonly cartTable: Locator;
  /** Cart line rows only, header row excluded (many). */
  readonly cartRow: Locator;
  readonly rainJacketRow: Locator;
  readonly dayPackRow: Locator;
  readonly orderSummary: Locator;
  readonly orderSummaryHeading: Locator;
  readonly subtotalAmount: Locator;
  /** Whole VAT line incl. label, e.g. 'VAT 19%: €26.60'. */
  readonly vatLine: Locator;
  readonly vatAmount: Locator;
  readonly totalAmount: Locator;
  readonly proceedToCheckoutLink: Locator;
  readonly emptyCartButton: Locator;
  readonly emptyCartDialog: Locator;
  readonly confirmEmptyCartButton: Locator;
  readonly keepItemsButton: Locator;

  constructor(readonly page: Page) {
    this.pageHeading = page.getByRole('heading', { name: 'Your cart', exact: true });
    this.cartTable = page.getByRole('table');
    this.cartRow = page.getByRole('row').filter({ has: page.getByRole('cell') });
    this.rainJacketRow = this.rowFor('Rain Jacket');
    this.dayPackRow = this.rowFor('Day Pack');
    this.orderSummary = page
      .getByRole('complementary')
      .filter({ has: page.getByRole('heading', { name: 'Order summary', exact: true }) });
    this.orderSummaryHeading = page.getByRole('heading', { name: 'Order summary', exact: true });
    this.subtotalAmount = page.getByTestId('summary-subtotal');
    this.vatLine = page.getByRole('complementary').getByRole('paragraph').filter({ hasText: 'VAT 19%' });
    this.vatAmount = page.getByTestId('summary-vat');
    this.totalAmount = page.getByLabel('Order total', { exact: true });
    this.proceedToCheckoutLink = page.getByRole('link', { name: 'Proceed to checkout', exact: true });
    this.emptyCartButton = page.getByRole('button', { name: 'Empty cart', exact: true });
    this.emptyCartDialog = page.getByRole('dialog', { name: 'Empty cart?', exact: true });
    this.confirmEmptyCartButton = page.getByRole('button', { name: 'Yes, empty cart', exact: true });
    this.keepItemsButton = page.getByRole('button', { name: 'Keep items', exact: true });
  }

  async goto() {
    await this.page.goto('/cart');
  }

  /** Cart row for a product, picked by the exact name cell. */
  rowFor(name: string): Locator {
    return this.page.getByRole('row').filter({ has: this.page.getByRole('cell', { name, exact: true }) });
  }

  qtyIn(row: Locator): Locator {
    return row.getByRole('cell').nth(1);
  }

  lineTotalIn(row: Locator): Locator {
    return row.getByRole('cell').nth(2);
  }

  async proceedToCheckout() {
    await this.proceedToCheckoutLink.click();
  }

  /** Click Empty cart, then confirm with "Yes, empty cart". */
  async emptyCart() {
    await this.emptyCartButton.click();
    await this.confirmEmptyCartButton.click();
  }
}
