// Shared helpers for scan.mjs and verify-locators.mjs.
//
// Which app: ShopLab on this Mac by default. Set PLAYBOOK_SITE to a key of playbook/sites.json
// (for example toolshop) to work on that website instead; the console does this for you.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { chromium, selectors } from '@playwright/test';

export const PLAYBOOK_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITES = JSON.parse(fs.readFileSync(path.join(PLAYBOOK_DIR, 'sites.json'), 'utf8'));
export const SITE_KEY = process.env.PLAYBOOK_SITE || '';
if (SITE_KEY && !SITES[SITE_KEY]) throw new Error(`PLAYBOOK_SITE="${SITE_KEY}" is not in playbook/sites.json.`);
export const SITE = SITE_KEY ? SITES[SITE_KEY] : null;
export const BASE_URL = process.env.APP_URL || SITE?.url || 'http://localhost:4100';
/** ShopLab's locator files sit in playbook/locators/; another site's in playbook/locators/<site>/. */
export const LOCATORS_DIR = path.join(PLAYBOOK_DIR, 'locators', SITE_KEY);
export const TEST_ID_ATTRIBUTE = SITE?.testIdAttribute || 'data-testid';
selectors.setTestIdAttribute(TEST_ID_ATTRIBUTE);

/** Waits for a page to settle. Live websites may never go network-idle (chat widgets, polling), so that wait is capped. */
export async function settle(page) {
  await page.waitForLoadState('load');
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
}

/** Opens a browser page; runs an optional setup module (default export: async (page, baseURL) => {}). */
export async function openPage(setup) {
  const browser = await chromium.launch({ channel: process.env.CI ? undefined : 'chrome' });
  const context = await browser.newContext({ baseURL: BASE_URL });
  const page = await context.newPage();
  if (setup) {
    const file = path.isAbsolute(setup) ? setup : path.resolve(process.cwd(), setup);
    const mod = await import(pathToFileURL(file).href);
    await mod.default(page, BASE_URL);
  }
  return { browser, page };
}

/** Turns a locator string such as "getByRole('button', { name: 'Log in' })" into a Playwright locator. */
export function evalLocator(page, expr) {
  if (!/^getBy(Role|Label|Placeholder|TestId|Text|AltText|Title)\(|^locator\(/.test(expr.trim())) {
    throw new Error(`Unsupported locator: ${expr}`);
  }
  return new Function('page', `return page.${expr.trim()};`)(page);
}

export async function countOf(page, expr) {
  try { return await evalLocator(page, expr).count(); }
  catch (e) { return `error: ${e.message.split('\n')[0]}`; }
}

export const q = s => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
