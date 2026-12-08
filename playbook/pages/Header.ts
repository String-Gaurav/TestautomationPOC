import { type Page, type Locator } from '@playwright/test';

// Shared header (same on Products, Cart and Checkout). Locators: playbook/locators/Header.json
export class Header {
  readonly cartLink: Locator;
  readonly cartCount: Locator;
  readonly productsLink: Locator;

  constructor(readonly page: Page) {
    this.cartLink = page.getByRole('link', { name: 'Cart Items in cart', exact: true });
    this.cartCount = page.getByLabel('Items in cart', { exact: true });
    this.productsLink = page.getByRole('link', { name: 'Products', exact: true });
  }

  async openCart() {
    await this.cartLink.click();
  }

  async openProducts() {
    await this.productsLink.click();
  }
}
