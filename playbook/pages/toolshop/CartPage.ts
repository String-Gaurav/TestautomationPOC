import { type Page, type Locator } from '@playwright/test';

// Checkout step 1 (Cart) at /checkout. Locators: playbook/locators/toolshop/CartPage.json
// Never click proceedToCheckoutButton (story: no checkout).
export class CartPage {
  readonly cartStep: Locator;
  readonly cartLine: Locator;
  readonly lineProductTitle: Locator;
  readonly lineQuantity: Locator;
  readonly linePrice: Locator;
  readonly lineTotal: Locator;
  readonly cartTotal: Locator;
  readonly continueShoppingButton: Locator;
  readonly proceedToCheckoutButton: Locator;
  readonly signInStepEmailInput: Locator;
  readonly paymentMethodSelect: Locator;
  readonly billingStreetInput: Locator;

  constructor(readonly page: Page) {
    this.cartStep = page.getByRole('listitem').filter({ hasText: /^\s*Cart\s*1\s*$/ });
    this.cartLine = page.getByRole('row').filter({ has: page.getByTestId('product-title') });
    this.lineProductTitle = page.getByTestId('product-title');
    this.lineQuantity = page.getByRole('spinbutton', { name: /^Quantity for / });
    this.linePrice = page.getByTestId('product-price');
    this.lineTotal = page.getByTestId('line-price');
    this.cartTotal = page.getByRole('row', { name: /^Total / }).getByRole('cell').nth(3);
    this.continueShoppingButton = page.getByRole('button', { name: 'Continue Shopping', exact: true });
    this.proceedToCheckoutButton = page.getByRole('button', { name: 'Proceed to checkout', exact: true });
    this.signInStepEmailInput = page.getByTestId('email');
    this.paymentMethodSelect = page.getByLabel('Payment Method', { exact: true });
    this.billingStreetInput = page.getByLabel('Street', { exact: true });
  }

  /** The cart line whose product title is exactly this name. */
  lineFor(productName: string): Locator {
    return this.cartLine.filter({
      has: this.page.getByTestId('product-title').getByText(productName, { exact: true }),
    });
  }

  titleIn(line: Locator): Locator {
    return line.getByTestId('product-title');
  }

  quantityIn(line: Locator): Locator {
    return line.getByRole('spinbutton', { name: /^Quantity for / });
  }

  priceIn(line: Locator): Locator {
    return line.getByTestId('product-price');
  }

  totalIn(line: Locator): Locator {
    return line.getByTestId('line-price');
  }
}
