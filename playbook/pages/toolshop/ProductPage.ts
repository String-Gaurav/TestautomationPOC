import { type Page, type Locator } from '@playwright/test';

// Product detail page /product/:id. Locators: playbook/locators/toolshop/ProductPage.json
export class ProductPage {
  readonly productName: Locator;
  /** Price number WITHOUT '$', e.g. '12.58'. */
  readonly unitPrice: Locator;
  readonly quantityInput: Locator;
  readonly addToCartButton: Locator;
  /** Toast shown for a few seconds after Add to cart. */
  readonly addedToCartToast: Locator;

  constructor(readonly page: Page) {
    this.productName = page.getByRole('heading', { level: 1 });
    this.unitPrice = page.getByLabel('unit-price', { exact: true });
    this.quantityInput = page.getByLabel('Quantity', { exact: true });
    this.addToCartButton = page.getByRole('button', { name: 'Add to cart', exact: true });
    this.addedToCartToast = page.getByRole('alert', { name: 'Product added to shopping cart.', exact: true });
  }

  async addToCart() {
    await this.addToCartButton.click();
  }
}
