// The one import tests change: `act` wraps each click, fill and check.
// Element found → save its fingerprint and act. Not found → save evidence and fail fast.
// Approved fixes (and, in pass 2, candidate fixes) are applied from the fixes file.
import { test as base, expect, type Locator } from '@playwright/test';
import fs from 'node:fs';
import { SCAN_SOURCE } from './scan.mjs';
import { recipeToLocator } from './locators.mjs';
import { FIXES } from './store.mjs';

export { expect };

// Wait as long as Playwright's normal action wait before calling an element missing; only note it when slow.
const WAIT_MS = Number(process.env.SHOPLAB_WAIT_MS || 5000);
const SLOW_MS = 3000;

type Fix = { id: string; page: string; key: string; recipe: Record<string, string>; status: string };

export type Act = {
  click(locator: Locator): Promise<void>;
  fill(locator: Locator, value: string): Promise<void>;
  check(locator: Locator): Promise<void>;
  select(locator: Locator, label: string): Promise<void>;
};

function loadOverlay(): Fix[] {
  const mode = process.env.SHOPLAB_OVERLAY || 'approved';
  if (mode === 'none') return [];
  const allowed = mode === 'candidates' ? ['approved', 'candidate'] : ['approved'];
  try {
    return JSON.parse(fs.readFileSync(FIXES, 'utf8')).fixes.filter((f: Fix) => allowed.includes(f.status));
  } catch {
    return [];
  }
}

export const test = base.extend<{ act: Act }>({
  act: async ({ page, context }, use, testInfo) => {
    await context.addInitScript({ content: SCAN_SOURCE });
    const overlay = loadOverlay();
    const steps: unknown[] = [];
    const pagePath = () => { try { return new URL(page.url()).pathname; } catch { return ''; } };

    // Page-level redirects (for example, an expired session sending the browser to Login).
    const redirects: { from: string; to: string }[] = [];
    page.on('response', response => {
      const status = response.status();
      if (!response.request().isNavigationRequest() || status < 300 || status >= 400) return;
      const location = response.headers()['location'];
      redirects.push({ from: new URL(response.url()).pathname, to: location ? new URL(location, response.url()).pathname : '?' });
    });

    async function evidence(key: string, action: string, reason: string, fixId: string | null) {
      // 'all' keeps headings and test-ids too: needed to build a locator scoped to a card.
      const candidates = await page.evaluate(() => (window as any).__shoplab?.all('all') ?? []);
      await testInfo.attach('shoplab-evidence', {
        contentType: 'application/json',
        body: JSON.stringify({ key, page: pagePath(), action, reason, url: page.url(), usedFix: fixId, candidates }),
      });
      await testInfo.attach('shoplab-shot', { contentType: 'image/png', body: await page.screenshot() });
    }

    async function resolve(original: Locator, action: string): Promise<Locator> {
      const key = String(original);
      const fix = overlay.find(f => f.key === key && f.page === pagePath());
      const target = fix ? recipeToLocator(page, fix.recipe) : original;
      const started = Date.now();
      try {
        await target.first().waitFor({ state: 'attached', timeout: WAIT_MS });
      } catch {
        await evidence(key, action, 'not-found', fix?.id ?? null);
        throw new Error(`[shoplab] element not found: ${key} on ${pagePath()}`);
      }
      if ((await target.count()) > 1) {
        await evidence(key, action, 'ambiguous', fix?.id ?? null);
        throw new Error(`[shoplab] more than one element matches: ${key} on ${pagePath()}`);
      }
      const waited = Date.now() - started;
      const fp = await target.evaluate(el => (window as any).__shoplab.fp(el));
      steps.push({ key, page: pagePath(), action, fp, usedFix: fix?.id ?? null, slowMs: waited > SLOW_MS ? waited : null });
      return target;
    }

    await use({
      click: async l => { await (await resolve(l, 'click')).click(); },
      fill: async (l, value) => { await (await resolve(l, 'fill')).fill(value); },
      check: async l => { await (await resolve(l, 'check')).check(); },
      select: async (l, label) => { await (await resolve(l, 'select')).selectOption({ label }); },
    });

    await testInfo.attach('shoplab-steps', { contentType: 'application/json', body: JSON.stringify(steps) });
    if (redirects.length) await testInfo.attach('shoplab-redirects', { contentType: 'application/json', body: JSON.stringify(redirects) });
  },
});
