// API setup for verify-endpoints.mjs: logs in as the ShopLab shopper and returns the auth header.
// Endpoint files name it with "setup": "tools/setups/api-login.mjs".
// Default export: async (baseURL) => ({ headers, vars }). vars fill {{name}} in endpoint paths and examples.
import { seed } from '../../../poc/shoplab/seed.mjs';

export default async function login(baseURL) {
  const { email, password } = seed.users.shopper;
  const res = await fetch(new URL('/api/login', baseURL), {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }),
  });
  if (res.status !== 200) throw new Error(`Login as ${email} failed: ${res.status} ${await res.text()}`);
  const { token } = await res.json();
  return { headers: { Authorization: `Bearer ${token}` }, vars: {} };
}
