import { defineConfig } from '@playwright/test';

const PORT = Number(process.env.SHOPLAB_PORT || 4100);

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  workers: 4,
  retries: 0,
  timeout: 20_000,
  expect: { timeout: 4_000 },
  reporter: [['list'], ['./engine/reporter.mjs']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: 'chrome',
    actionTimeout: 5_000,
  },
  webServer: {
    // The release comes from SHOPLAB_RELEASE in the environment (v1 by default).
    command: 'node shoplab/server.mjs',
    url: `http://localhost:${PORT}/health`,
    reuseExistingServer: false,
    stdout: 'ignore',
  },
});
