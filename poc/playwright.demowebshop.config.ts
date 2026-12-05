import { defineConfig } from '@playwright/test';

// Tests for the public Tricentis demo web shop. One worker and no retries, to be gentle with a public site.
export default defineConfig({
  testDir: './tests/demowebshop',
  workers: 1,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['./engine/reporter.mjs']],
  use: { channel: 'chrome', actionTimeout: 15_000, navigationTimeout: 30_000 },
});
