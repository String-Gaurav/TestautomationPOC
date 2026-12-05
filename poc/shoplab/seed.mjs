// Test data for the mini ShopLab. Local demo values only.
export const seed = {
  users: {
    shopper: { email: 'shopper@shoplab.test', password: 'shoplab-demo' },
  },
  products: [
    { sku: 'TR2', name: 'Trail Runner 2', price: 50 },
    { sku: 'CW1', name: 'City Walker', price: 40 },
    { sku: 'RJ3', name: 'Rain Jacket', price: 80 },
    { sku: 'DP4', name: 'Day Pack', price: 30 },
  ],
  // Loaded by /cart?seed=demo so cart tests start from a known state.
  demoCart: { TR2: 2 },
};

// What test plans read through {{name.field}} placeholders.
export const data = seed.users;
