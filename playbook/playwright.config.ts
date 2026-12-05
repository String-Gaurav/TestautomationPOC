import { defineConfig } from '@playwright/test';

// Test runs start their own ShopLab on 4110, so they never clash with the one the console runs on 4100.
// The ShopLab version comes from SHOPLAB_RELEASE / SHOPLAB_SWITCHES in the environment.
const PORT = Number(process.env.PLAYBOOK_APP_PORT || 4110);
// The pipeline runner points this at the run folder, for example ../playbook/runs/STORY-001/results
const OUT = process.env.PLAYBOOK_RESULTS_DIR || 'test-results/latest';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  outputDir: 'test-results/artifacts',
  reporter: [
    ['list'],
    ['json', { outputFile: `${OUT}/results.json` }],
    ['junit', { outputFile: `${OUT}/junit.xml` }],
    ['html', { outputFolder: `${OUT}/html`, open: 'never' }],
  ],
  use: {
    baseURL: `http://localhost:${PORT}`,
    // Locally we use the installed Google Chrome; in CI the Playwright Docker image brings Chromium.
    channel: process.env.CI ? undefined : 'chrome',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'node ../poc/shoplab/server.mjs',
    url: `http://localhost:${PORT}/health`,
    reuseExistingServer: false,
    env: { SHOPLAB_PORT: String(PORT) },
    stdout: 'ignore',
  },
});
