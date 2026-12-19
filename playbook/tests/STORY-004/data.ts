import { expect } from '@playwright/test';
import { ProductsPage } from '../../pages/ProductsPage';
import { Header } from '../../pages/Header';

// Test data for STORY-004 (from test-cases.json / plan.md).
export const PRODUCTS = [
  { name: 'Trail Runner 2', price: '€50.00' },
  { name: 'City Walker', price: '€40.00' },
  { name: 'Rain Jacket', price: '€80.00' },
  { name: 'Day Pack', price: '€30.00' },
] as const;

export type BasketLine = { name: string; qty: number };

/** Rain Jacket ×1 and Day Pack ×2 (header count 3). */
export const MAIN_BASKET: BasketLine[] = [
  { name: 'Rain Jacket', qty: 1 },
  { name: 'Day Pack', qty: 2 },
];

export const MAIN_SUMMARY = { subtotal: '€140.00', vat: '€26.60', total: '€166.60' };

export const CITY_WALKER_BASKET: BasketLine[] = [{ name: 'City Walker', qty: 1 }];
export const CITY_WALKER_SUMMARY = { subtotal: '€40.00', vat: '€7.60', total: '€47.60' };

/**
 * Opens Products and adds the basket through the UI, one click at a time.
 * After every click it waits for the header count to go up, so clicks never outrun the page.
 * Returns the final count.
 */
export async function addBasketFromProducts(products: ProductsPage, header: Header, basket: BasketLine[]) {
  await products.goto();
  let count = 0;
  for (const line of basket) {
    for (let i = 0; i < line.qty; i++) {
      await products.addToCart(line.name);
      count++;
      await expect(header.cartCount).toHaveText(String(count));
    }
  }
  return count;
}
