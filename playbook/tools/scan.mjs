#!/usr/bin/env node
// Lists every interactive element on a page, with suggested locators and how many elements each one matches.
//
//   node playbook/tools/scan.mjs /login
//   node playbook/tools/scan.mjs /cart --setup playbook/tools/setups/cart-with-items.mjs
//   node playbook/tools/scan.mjs /products --json
//
// The app is ShopLab at http://localhost:4100, or the website PLAYBOOK_SITE names in playbook/sites.json.
// It never reads data-gt attributes: those are a hidden answer key for another project.
import { openPage, countOf, q, BASE_URL, settle, TEST_ID_ATTRIBUTE } from './locator-utils.mjs';

const args = process.argv.slice(2);
const flag = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const setup = flag('--setup');
const asJson = args.includes('--json');
const target = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--setup') || '/';

const { browser, page } = await openPage(setup);
try {
  await page.goto(new URL(target, BASE_URL).href);
  await settle(page);

  const raw = await page.evaluate(testIdAttr => {
    const sel = `a[href],button,input,select,textarea,[role=button],[role=link],[role=checkbox],[role=tab],[role=menuitem],[role=dialog],[role=alert],[role=status],[${testIdAttr}],h1,h2`;
    const clean = s => (s || '').trim().replace(/\s+/g, ' ').slice(0, 80) || null;
    return [...document.querySelectorAll(sel)].map(el => {
      const labelEl = el.id ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`) : el.closest('label');
      const visible = !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length) && getComputedStyle(el).visibility !== 'hidden';
      return {
        tag: el.tagName.toLowerCase(), type: el.getAttribute('type'), roleAttr: el.getAttribute('role'),
        text: clean(el.innerText), ariaLabel: el.getAttribute('aria-label'), label: clean(labelEl?.innerText),
        placeholder: el.getAttribute('placeholder'), testId: el.getAttribute(testIdAttr),
        id: el.id || null, href: el.getAttribute('href'), visible,
      };
    });
  }, TEST_ID_ATTRIBUTE);

  const implicitRole = e => {
    if (e.roleAttr) return e.roleAttr;
    if (e.tag === 'a') return 'link';
    if (e.tag === 'button') return 'button';
    if (e.tag === 'select') return 'combobox';
    if (e.tag === 'textarea') return 'textbox';
    if (/^h[1-6]$/.test(e.tag)) return 'heading';
    if (e.tag === 'input') {
      const t = (e.type || 'text').toLowerCase();
      if (['checkbox', 'radio'].includes(t)) return t;
      if (['submit', 'button', 'reset'].includes(t)) return 'button';
      if (t === 'search') return 'searchbox';
      if (['text', 'email', 'tel', 'url'].includes(t)) return 'textbox';
      return null; // password and others have no role Playwright can find by
    }
    return null;
  };

  const elements = [];
  for (const e of raw) {
    const role = implicitRole(e);
    const name = e.ariaLabel || e.label || (e.tag === 'input' ? e.placeholder : e.text);
    const candidates = [];
    if (role && name) candidates.push(`getByRole(${q(role)}, { name: ${q(name)}, exact: true })`);
    if (e.label) candidates.push(`getByLabel(${q(e.label)}, { exact: true })`);
    if (e.placeholder) candidates.push(`getByPlaceholder(${q(e.placeholder)})`);
    if (e.testId) candidates.push(`getByTestId(${q(e.testId)})`);
    if (e.text && !['input', 'select', 'textarea'].includes(e.tag)) candidates.push(`getByText(${q(e.text)}, { exact: true })`);
    const counted = [];
    for (const c of candidates) counted.push({ locator: c, matches: await countOf(page, c) });
    elements.push({ tag: e.tag, role, name, visible: e.visible, testId: e.testId, id: e.id, candidates: counted });
  }

  if (asJson) {
    console.log(JSON.stringify({ url: page.url(), elements }, null, 2));
  } else {
    console.log(`Page: ${page.url()}\n`);
    console.log('Accessibility tree:\n' + await page.locator('body').ariaSnapshot() + '\n');
    console.log('Interactive elements (matches = how many elements the locator finds; you want exactly 1):\n');
    elements.forEach((el, i) => {
      console.log(`${i + 1}. <${el.tag}> role=${el.role ?? '-'} name=${JSON.stringify(el.name)}${el.visible ? '' : '  [hidden now]'}`);
      for (const c of el.candidates) console.log(`     ${c.matches === 1 ? '✓' : '✗'} ${c.locator}   → ${c.matches}`);
    });
  }
} finally {
  await browser.close();
}
