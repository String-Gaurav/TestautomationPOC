#!/usr/bin/env node
// Checks every saved locator in playbook/locators/*.json on its page
// (or playbook/locators/<site>/*.json when PLAYBOOK_SITE names a website from playbook/sites.json).
// Each primary and fallback must match exactly 1 element, except:
//   "many": true          → a repeated element (product cards); needs at least 1
//   "appearsAfter": "…"   → only shows after an action (a dialog, an error); not counted, just listed
//
//   node playbook/tools/verify-locators.mjs              (all pages)
//   node playbook/tools/verify-locators.mjs LoginPage    (one page)
import fs from 'node:fs';
import path from 'node:path';
import { openPage, countOf, BASE_URL, PLAYBOOK_DIR, LOCATORS_DIR, settle } from './locator-utils.mjs';

const dir = LOCATORS_DIR;
const only = process.argv.slice(2).map(a => a.replace(/\.json$/, ''));
const files = (fs.existsSync(dir) ? fs.readdirSync(dir) : []).filter(f => f.endsWith('.json') && (!only.length || only.includes(f.replace(/\.json$/, ''))));
if (!files.length) { console.log(`No locator files found in ${path.relative(PLAYBOOK_DIR, dir) || 'locators'}/.`); process.exit(0); }

let problems = 0;
for (const file of files) {
  const store = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
  const setup = store.setup ? path.resolve(PLAYBOOK_DIR, store.setup) : undefined;
  const { browser, page } = await openPage(setup);
  try {
    await page.goto(new URL(store.url || '/', BASE_URL).href);
    await settle(page);
    console.log(`\n${store.page} (${store.url})`);
    for (const [name, el] of Object.entries(store.elements || {})) {
      if (el.appearsAfter) { console.log(`  • ${name}: not counted, appears after ${el.appearsAfter}`); continue; }
      for (const kind of ['primary', 'fallback']) {
        if (!el[kind]) continue;
        const n = await countOf(page, el[kind]);
        const ok = el.many ? typeof n === 'number' && n >= 1 : n === 1;
        if (!ok) problems++;
        console.log(`  ${ok ? '✓' : '✗'} ${name}.${kind}: ${el[kind]} → ${n}`);
      }
    }
  } finally {
    await browser.close();
  }
}
console.log(problems ? `\n${problems} locator(s) need fixing.` : '\nAll locators OK.');
process.exit(problems ? 1 : 0);
