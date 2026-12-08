import { type Page, type Locator } from '@playwright/test';

// Locators: playbook/locators/ProductsPage.json
export class ProductsPage {
  readonly pageHeading: Locator;
  /** All product cards (many). */
  readonly productCard: Locator;
  readonly rainJacketAddToCartButton: Locator;
  readonly dayPackAddToCartButton: Locator;
  readonly cityWalkerAddToCartButton: Locator;
  /** "Added to cart" toasts (many: they stack, one per click). Use .last() or toHaveCount(n). */
  readonly addedToCartToast: Locator;

  constructor(readonly page: Page) {
    this.pageHeading = page.getByRole('heading', { name: 'Products', exact: true });
    this.productCard = page.getByRole('article');
    this.rainJacketAddToCartButton = this.addToCartButtonFor('Rain Jacket');
    this.dayPackAddToCartButton = this.addToCartButtonFor('Day Pack');
    this.cityWalkerAddToCartButton = this.addToCartButtonFor('City Walker');
    this.addedToCartToast = page.getByRole('status').filter({ hasText: 'Added to cart' });
  }

  async goto() {
    await this.page.goto('/products');
  }

  /** The product card picked by its name (never by position). */
  cardFor(name: string): Locator {
    return this.productCard.filter({ has: this.page.getByRole('heading', { name, exact: true }) });
  }

  /** productCardName inside the card for this product. */
  nameIn(name: string): Locator {
    return this.cardFor(name).getByRole('heading', { level: 3 });
  }

  /** productCardPrice inside the card for this product, e.g. '€30.00'. */
  priceFor(name: string): Locator {
    return this.cardFor(name).getByRole('paragraph');
  }

  /** productCardAddToCartButton inside the card for this product. */
  addToCartButtonFor(name: string): Locator {
    return this.cardFor(name).getByRole('button', { name: 'Add to cart', exact: true });
  }

  async addToCart(name: string) {
    await this.addToCartButtonFor(name).click();
  }
}
