import { type Page, type Locator } from '@playwright/test';

/**
 * Page object for /products.
 * All locators come from playbook/locators/ProductsPage.json (addedBy STORY-002).
 */
export class ProductsPage {
  /** Page H1 'Products'; use to assert login landed on the Products page. */
  readonly productsHeading: Locator;
  /** Header cart badge showing the number of items in the cart. */
  readonly cartBadge: Locator;
  /** Repeated product card (4 on the page). Filter via productCardByName(). */
  readonly productCard: Locator;
  /** Repeated 'Add to cart' button (one per card). */
  readonly addToCartButton: Locator;
  /** Add to cart button inside the City Walker (€40.00) card. */
  readonly addToCartCityWalker: Locator;
  /** Add to cart button inside the Day Pack (€30.00) card. */
  readonly addToCartDayPack: Locator;

  constructor(readonly page: Page) {
    this.productsHeading = page.getByRole('heading', { name: 'Products', exact: true });
    this.cartBadge = page.getByTestId('cart-count');
    this.productCard = page.getByTestId('product-card');
    this.addToCartButton = page.getByRole('button', { name: 'Add to cart', exact: true });
    this.addToCartCityWalker = page
      .getByTestId('product-card')
      .filter({ hasText: 'City Walker' })
      .getByRole('button', { name: 'Add to cart' });
    this.addToCartDayPack = page
      .getByTestId('product-card')
      .filter({ hasText: 'Day Pack' })
      .getByRole('button', { name: 'Add to cart' });
  }

  async goto() {
    await this.page.goto('/products');
  }

  /** The product card containing the given product name (store pattern for `productCard`). */
  productCardByName(name: string): Locator {
    return this.productCard.filter({ hasText: name });
  }
}
