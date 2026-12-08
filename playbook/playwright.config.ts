import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type PlaywrightTestProject } from '@playwright/test';

// Test runs start their own ShopLab on 4110, so they never clash with the one the console runs on 4100.
// The ShopLab version comes from SHOPLAB_RELEASE / SHOPLAB_SWITCHES in the environment.
const PORT = Number(process.env.PLAYBOOK_APP_PORT || 4110);
// The pipeline runner points this at the run folder, for example ../playbook/runs/STORY-001/results
const OUT = process.env.PLAYBOOK_RESULTS_DIR || 'test-results/latest';

// A story that tests another website has tests/<STORY-ID>/site.json, for example { "site": "toolshop" },
// naming an entry in sites.json. Its tests run against that website; all other tests run against ShopLab.
const HERE = path.dirname(fileURLToPath(import.meta.url));
const SITES: Record<string, { name: string; url: string; testIdAttribute?: string }> =
  JSON.parse(fs.readFileSync(path.join(HERE, 'sites.json'), 'utf8'));
const bySite: Record<string, string[]> = {};
for (const dir of fs.readdirSync(path.join(HERE, 'tests'))) {
  const marker = path.join(HERE, 'tests', dir, 'site.json');
  if (!fs.existsSync(marker)) continue;
  const site = JSON.parse(fs.readFileSync(marker, 'utf8')).site;
  if (!SITES[site]) throw new Error(`tests/${dir}/site.json names "${site}", which is not in sites.json.`);
  (bySite[site] ||= []).push(dir);
}
const siteFolders = Object.values(bySite).flat();

// Start ShopLab only when the run includes ShopLab tests (a run of one website story doesn't need it).
const picked = process.argv.slice(2).filter(a => !a.startsWith('-')).map(a => a.replace(/^tests\//, '').split('/')[0]);
const needsShopLab = !picked.length || picked.some(d => !siteFolders.includes(d));

const projects: PlaywrightTestProject[] = [
  { name: 'shoplab', testIgnore: siteFolders.map(d => `**/${d}/**`), use: { baseURL: `http://localhost:${PORT}` } },
  ...Object.entries(bySite).map(([site, dirs]) => ({
    name: site,
    testMatch: dirs.map(d => `**/${d}/**/*.spec.ts`),
    // A real website over the internet is slower than ShopLab on this Mac.
    timeout: 60_000,
    expect: { timeout: 10_000 },
    use: { baseURL: SITES[site].url, testIdAttribute: SITES[site].testIdAttribute || 'data-testid' },
  })),
];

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
    // Locally we use the installed Google Chrome; in CI the Playwright Docker image brings Chromium.
    channel: process.env.CI ? undefined : 'chrome',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects,
  webServer: needsShopLab ? {
    command: 'node ../poc/shoplab/server.mjs',
    url: `http://localhost:${PORT}/health`,
    reuseExistingServer: false,
    env: { SHOPLAB_PORT: String(PORT) },
    stdout: 'ignore',
  } : undefined,
});
