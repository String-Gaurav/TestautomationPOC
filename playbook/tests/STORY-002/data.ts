// Shared test data for STORY-002 (from the plan / seed data).

export const SHOPPER = {
  email: 'shopper@shoplab.test',
  password: 'shoplab-demo',
};

export const WRONG_PASSWORD = 'wrong-pass';
export const UNREGISTERED_EMAIL = 'nobody@shoplab.test';

export const LOGIN_ERROR_TEXT = 'Wrong email or password';

export const PRODUCTS = {
  cityWalker: { name: 'City Walker', price: '€40.00' },
  dayPack: { name: 'Day Pack', price: '€30.00' },
  trailRunner: { name: 'Trail Runner 2', price: '€50.00' },
  rainJacket: { name: 'Rain Jacket', price: '€80.00' },
} as const;

/** Story-expected order summary for City Walker + Day Pack (VAT 19%). */
export const ORDER_SUMMARY = {
  subtotal: '€70.00',
  vat: '€13.30',
  total: '€83.30',
} as const;

export const CHECKOUT_STEP_1 = 'Step 1 of 4: Address';
