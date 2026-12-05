// Test data that must be different on every run (for example, a new account's email).
export function uniqueData(prefix = 'shoplab') {
  const id = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  return { email: `${prefix}.${id}@example.com` };
}
