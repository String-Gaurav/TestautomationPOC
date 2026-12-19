import { type Page, type Locator } from '@playwright/test';

// Toolshop header. Locators: playbook/locators/toolshop/Header.json
export class Header {
  readonly homeLink: Locator;
  readonly signInLink: Locator;
  /** Only rendered once the cart has at least 1 item. */
  readonly cartLink: Locator;
  /** Number badge; not rendered at all while the cart is empty. */
  readonly cartCount: Locator;

  constructor(readonly page: Page) {
    this.homeLink = page.getByRole('link', { name: 'Home', exact: true });
    this.signInLink = page.getByRole('link', { name: 'Sign in', exact: true });
    this.cartLink = page.getByRole('link', { name: 'cart', exact: true });
    this.cartCount = page.getByTestId('cart-quantity');
  }

  async goHome() {
    await this.homeLink.click();
  }

  async openCart() {
    await this.cartLink.click();
  }
}
