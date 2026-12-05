// Shared helpers for scan.mjs and verify-locators.mjs.
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

export const PLAYBOOK_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const BASE_URL = process.env.APP_URL || 'http://localhost:4100';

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
