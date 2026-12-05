// Setup mode, Door 1 (new app): plan → do each step live and keep a diary → build test files
// from the diary → gates → stability screen → element memory.
// Usage: node engine/setup.mjs [--plan setup/plan.md] [--out tests/generated] [--config file] [--runs 5] [--dry]
//   --dry  finds every element and locator on the current page, but types and clicks nothing.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { chromium } from '@playwright/test';
import { SCAN_SOURCE } from './scan.mjs';
import { makeRecipe, recipeToLocator, recipeToCode, gradeLocator } from './locators.mjs';
import { isRisky, textSim } from './matcher.mjs';
import { readPlan } from './plan.mjs';
import { aiEnabled, chooseElement, AI } from './ai.mjs';
import { uniqueData } from './data.mjs';
import { loadMemory, saveMemory, remember, STATE_DIR } from './store.mjs';
import { BASE, runPlaywright, startShop, stamp, table } from './common.mjs';

const argv = process.argv.slice(2);
const opt = (name, fallback) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : fallback);
const PLAN = opt('--plan', 'setup/plan.md');
const OUT = opt('--out', 'tests/generated');
const CONFIG = opt('--config', null);
const SCREEN_RUNS = Number(opt('--runs', 5));
const DRY = argv.includes('--dry');
const FIND_MS = Number(process.env.SHOPLAB_FIND_MS || 5000);
const norm = s => (s || '').toLowerCase().replace(/[^a-z0-9€$]+/g, '');

// ---------- 1. Read the plan ----------
const { journeys, data: dataFile } = readPlan(PLAN);
const dataModule = dataFile ? await import(path.resolve(dataFile)) : { data: {} };
const importPath = target => {
  const rel = path.relative(OUT, target).split(path.sep).join('/');
  return rel.startsWith('.') ? rel : `./${rel}`;
};

// "{{user.email}}" → the live value, plus the code that reads it from the data file.
// "{{unique.email}}" → a new value on every run.
function valueOf(value, unique) {
  const m = value.match(/^\{\{(\w+)\.(\w+)\}\}$/);
  if (!m) return { live: value, code: JSON.stringify(value) };
  if (m[1] === 'unique') return { live: unique[m[2]], code: `unique.${m[2]}`, unique: true };
  const live = dataModule.data?.[m[1]]?.[m[2]];
  if (live === undefined) throw new Error(`No value for ${value} in ${dataFile || '(no data file)'}`);
  return { live, code: `data.${m[1]}.${m[2]}` };
}

// ---------- 2. Find the element a step means: simple matching first, then the AI if it is on ----------
const ROLES = {
  fill: ['textbox', 'searchbox', 'combobox'],
  select: ['combobox', 'listbox'],
  check: ['checkbox', 'radio', 'switch'],
  click: ['button', 'link', 'checkbox', 'tab', 'menuitem'],
};

function pick(all, step) {
  let pool = all.filter(f => f.visible);
  if (ROLES[step.kind]) pool = pool.filter(f => ROLES[step.kind].includes(f.role));
  if (step.kind === 'fill') pool = pool.filter(f => f.tag !== 'select');
  if (step.role) pool = pool.filter(f => f.role === step.role);
  // "in X": inside the card called X, or inside the dialog, form or panel called X but not inside another card.
  if (step.card) {
    const boxName = f => norm(f.container.split(':').slice(1).join(':'));
    pool = pool.filter(f => norm(f.card) === norm(step.card) || (!f.card && boxName(f) === norm(step.card)));
  }
  const t = norm(step.target);
  let hits = pool.filter(f => norm(f.name) === t);
  if (!hits.length) hits = pool.filter(f => norm(f.name).includes(t));
  // Last resort: a control with no label, found by the loose text right next to it.
  if (!hits.length) hits = pool.filter(f => !f.name && f.nearText && norm(f.nearText).includes(t)).map(f => ({ ...f, foundByNearText: true }));
  if (step.kind.startsWith('expect') && hits.length > 1) {
    // Prefer a meaningful element, then the innermost one (a wrapper repeats its child's text).
    const meaningful = hits.filter(f => f.role !== 'generic' || f.testid);
    if (meaningful.length) hits = meaningful;
    const deepest = Math.max(...hits.map(f => f.path.split('>').length));
    hits = hits.filter(f => f.path.split('>').length === deepest);
  }
  return hits;
}

async function scan(page, mode) {
  for (let i = 0; i < 10; i++) {
    try { return await page.evaluate(m => window.__shoplab.all(m), mode); } catch { await page.waitForTimeout(100); }
  }
  return [];
}

async function findTarget(page, step, history) {
  const deadline = Date.now() + (DRY ? 1000 : FIND_MS);
  let hits = [];
  let scanned = [];
  while (Date.now() < deadline) {
    scanned = await scan(page, step.kind.startsWith('expect') ? 'all' : 'interactive');
    hits = pick(scanned, step);
    if (hits.length === 1) return { el: hits[0], all: await scan(page, 'all') };
    await page.waitForTimeout(250);
  }
  const where = step.card ? ` in "${step.card}"` : '';
  const why = hits.length
    ? `${hits.length} elements match "${step.target}"${where}: ${hits.slice(0, 4).map(h => `${h.role} "${h.name}"`).join(', ')}`
    : `nothing matches "${step.target}"${where}`;
  if (!aiEnabled()) throw new Error(`${why}; needs the AI step or a person`);

  // The AI step: show it the matches (or the closest elements, if nothing matched) and let it pick one.
  const pool = hits.length > 1 ? hits : scanned
    .filter(f => f.visible && (!ROLES[step.kind] || ROLES[step.kind].includes(f.role)))
    .map(f => ({ f, s: Math.max(textSim(step.target, f.name), textSim(step.target, f.nearText || '')) }))
    .sort((a, b) => b.s - a.s).slice(0, 20).map(x => x.f);
  const ai = await chooseElement({
    purpose: 'setup',
    context: `Page: "${await page.title()}" (${page.url()}). Earlier steps: ${history.slice(-6).join('; ') || 'none'}.`,
    task: `Step: ${step.line}`,
    candidates: pool,
  });
  if (ai.choice > 0 && ai.confidence === 'high') {
    return { el: { ...pool[ai.choice - 1], pickedByAI: { ...ai, among: pool.length, why } }, all: await scan(page, 'all') };
  }
  const suggestion = ai.choice > 0 ? `suggested ${pool[ai.choice - 1].role} "${pool[ai.choice - 1].name}" but was not sure` : 'found no match';
  throw new Error(`${why}; the AI ${suggestion} ("${ai.reason}"); needs a person`);
}

async function waitFor(check, describe) {
  const deadline = Date.now() + FIND_MS;
  let last = '';
  while (Date.now() < deadline) {
    const r = await check();
    if (r.ok) return;
    last = r.actual;
    await new Promise(res => setTimeout(res, 250));
  }
  throw new Error(`${describe}; page shows "${String(last).slice(0, 120)}"`);
}

// ---------- 3. Do each step live and keep a diary ----------
async function explore(browser, journey) {
  const context = await browser.newContext({ baseURL: BASE });
  await context.addInitScript({ content: SCAN_SOURCE });
  const page = await context.newPage();
  const unique = uniqueData('gaurav');
  const diary = [];
  const questions = [];
  try {
    for (const step of journey.steps) {
      if (step.kind === 'question') { questions.push(step.text); continue; }
      if (step.kind === 'open') {
        await page.goto(step.path, { timeout: 30000 });
        diary.push({ step, code: `await page.goto(${JSON.stringify(step.path)});` });
        continue;
      }
      if (step.kind === 'expect-page') {
        if (!DRY) {
          await waitFor(async () => {
            const text = await page.locator('body').innerText().catch(() => '');
            return { ok: text.includes(step.value), actual: text.replace(/\s+/g, ' ') };
          }, `the page does not contain "${step.value}"`);
        }
        diary.push({ step, code: `await expect(page.locator('body')).toContainText(${JSON.stringify(step.value)});`, dry: DRY });
        continue;
      }

      const { el, all } = await findTarget(page, step, diary.map(d => d.step.line));
      if (['click', 'check'].includes(step.kind) && isRisky(el) && !step.approved) {
        throw new Error(`blocked a dangerous ${step.kind} on "${el.name}" (the plan did not approve it)`);
      }
      const recipe = makeRecipe(el, all);
      if (!recipe) throw new Error(`no stable locator for "${step.target}" (no test-id, unique name, label or id)`);
      const locator = recipeToLocator(page, recipe);
      const count = await locator.count();
      if (count !== 1) throw new Error(`locator ${recipeToCode(recipe)} finds ${count} elements`);
      const loc = recipeToCode(recipe);
      const entry = { step, recipe, el, dry: DRY };
      if (el.foundByNearText) entry.note = `no label: found by the text next to it ("${el.nearText.slice(0, 40)}…"); ask developers to add a label`;
      if (el.pickedByAI) entry.note = `🤖 picked by the AI (${AI.model}) from ${el.pickedByAI.among}: "${el.pickedByAI.reason}" · please confirm`;

      if (step.kind === 'fill') {
        const v = valueOf(step.value, unique);
        entry.unique = v.unique;
        const current = DRY ? '' : await locator.inputValue();
        if (step.ifEmpty && current) {
          entry.note = `already filled ("${current}"), so only checked`;
          entry.code = `await expect(${loc}).not.toHaveValue('');`;
        } else {
          if (!DRY) await locator.fill(String(v.live));
          entry.note = step.ifEmpty ? 'was empty, so filled' : entry.note || null;
          entry.code = `await act.fill(${loc}, ${v.code});`;
        }
      } else if (step.kind === 'select') {
        if (!DRY) await locator.selectOption({ label: step.value });
        entry.code = `await act.select(${loc}, ${JSON.stringify(step.value)});`;
      } else if (step.kind === 'click') {
        if (!DRY) await locator.click();
        entry.code = `await act.click(${loc});`;
      } else if (step.kind === 'check') {
        if (!DRY) await locator.check();
        entry.code = `await act.check(${loc});`;
      } else if (step.kind === 'expect-visible') {
        if (!DRY) await locator.waitFor({ state: 'visible', timeout: FIND_MS });
        entry.code = `await expect(${loc}).toBeVisible();`;
      } else if (step.kind === 'expect-text') {
        if (!DRY) {
          await waitFor(async () => {
            const actual = (await locator.innerText().catch(() => '')).trim();
            return { ok: actual === step.value, actual };
          }, `expected "${step.value}"`);
        }
        entry.code = `await expect(${loc}).toHaveText(${JSON.stringify(step.value)});`;
      }
      diary.push(entry);
    }
    return { ok: true, diary, questions };
  } catch (e) {
    // Add what the page itself says (validation and error messages), which usually explains the failure.
    const said = await page.evaluate(() => [...document.querySelectorAll('[role="alert"],[class*="error"],[class*="validation"],[class*="warning"]')]
      .filter(el => el.offsetParent && el.textContent.trim() && el.children.length < 5)
      .map(el => el.textContent.replace(/\s+/g, ' ').trim()).slice(0, 3)).catch(() => []);
    const pageSays = [...new Set(said)].length ? ` · the page says: "${[...new Set(said)].join('" / "')}"` : '';
    return { ok: false, diary, questions, error: e.message.split('\n')[0] + pageSays, url: page.url() };
  } finally {
    await context.close();
  }
}

// ---------- 4. Build the test file from the diary (a template; nothing is retyped) ----------
const slug = j => j.title.slice(j.id.length + 1).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const fileFor = j => path.join(OUT, `${j.id.toLowerCase()}-${slug(j)}.spec.ts`);

function buildFile(journey, result) {
  const usesUnique = result.diary.some(d => d.unique);
  const usesData = result.diary.some(d => d.code.includes('data.'));
  const body = result.diary.map(d => `  // ${d.step.line}${d.note ? ` (${d.note})` : ''}\n  ${d.code}`).join('\n');
  const open = result.questions.map(q => `  // OPEN QUESTION for a person: ${q}`).join('\n');
  return [
    `// Generated by ShopLab Setup from ${PLAN} (journey ${journey.id}).`,
    '// To change this test, edit the plan and run Setup again.',
    `import { test, expect } from '${importPath('engine/fixture')}';`,
    ...(usesData ? [`import { data } from '${importPath(dataFile)}';`] : []),
    ...(usesUnique ? [`import { uniqueData } from '${importPath('engine/data.mjs')}';`] : []),
    '',
    `test(${JSON.stringify(journey.title)}, async ({ page, act }) => {`,
    ...(usesUnique ? ["  const unique = uniqueData('gaurav');"] : []),
    ...(open ? [open] : []),
    body,
    '});',
    '',
  ].join('\n');
}

// ---------- 5. Gates ----------
const GATE_NAMES = ['Every step worked in the browser', 'Has real checks and ends with one', 'No position-based locators',
  'Dangerous clicks only where approved', 'Compiles', `Stability screen (${SCREEN_RUNS} runs)`];

function staticGates(result) {
  const gates = [];
  gates.push(['Every step worked in the browser', result.ok, result.ok ? '' : result.error]);
  if (!result.ok) return gates;
  const kinds = result.diary.map(d => d.step.kind);
  const checks = kinds.filter(k => k.startsWith('expect')).length;
  gates.push(['Has real checks and ends with one', checks > 0 && kinds.at(-1)?.startsWith('expect'), `${checks} check(s)`]);
  const positional = result.diary.filter(d => /\.nth\(|\.first\(\)|\.last\(\)|nth-child/.test(d.code));
  gates.push(['No position-based locators', positional.length === 0, positional.map(d => d.step.line).join('; ')]);
  const risky = result.diary.filter(d => ['click', 'check'].includes(d.step.kind) && d.el && isRisky(d.el));
  gates.push(['Dangerous clicks only where approved', risky.every(d => d.step.approved),
    risky.length ? `${risky.length} approved dangerous step(s)` : 'none']);
  return gates;
}

// ---------- Run ----------
const runId = stamp();
const runDir = path.join(STATE_DIR, 'runs', `${runId}-setup`);
const external = journeys.some(j => j.steps.some(s => s.kind === 'open' && /^https?:\/\/(?!localhost)/.test(s.path)));
console.log(`Setup${DRY ? ' (dry run: nothing is typed or clicked)' : ''}: ${journeys.length} journey(s) in ${PLAN}.`);

if (!DRY) {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
}
const shop = external ? null : await startShop('v1');
const browser = await chromium.launch({ channel: 'chrome' });
const results = [];
for (const j of journeys) {
  const result = await explore(browser, j);
  const gates = staticGates(result);
  const passed = !DRY && gates.every(g => g[1]);
  if (passed) fs.writeFileSync(fileFor(j), buildFile(j, result));
  results.push({ journey: j, result, gates, file: passed ? fileFor(j) : null });
  console.log(`  ${result.ok ? '✓' : '✗'} ${j.title}${result.ok ? '' : `: ${result.error}`}`);
  for (const q of result.questions) console.log(`    ? needs a person: ${q}`);
}
await browser.close();
shop?.kill();

// Compile check, then the stability screen (no retries).
let screen = { tests: [] };
let compiles = false;
if (!DRY && results.some(r => r.file)) {
  const configArgs = CONFIG ? ['--config', CONFIG] : [];
  compiles = spawnSync('npx', ['playwright', 'test', ...configArgs, OUT, '--list'], { encoding: 'utf8' }).status === 0;
  if (compiles) {
    screen = runPlaywright({ release: 'v1', pass: 'screen', runDir, overlay: 'none', config: CONFIG,
      args: [OUT, `--repeat-each=${SCREEN_RUNS}`, '--retries=0'] });
  }
}

const memory = loadMemory();
const records = [];
for (const r of results.filter(r => r.file)) {
  const runs = screen.tests.filter(t => t.title === r.journey.title);
  const green = runs.filter(t => t.status === 'passed').length;
  r.gates.push(['Compiles', compiles, '']);
  r.gates.push([`Stability screen (${SCREEN_RUNS} runs)`, green === SCREEN_RUNS, `${green}/${SCREEN_RUNS} passed`]);
  r.screenErrors = [...new Set(runs.filter(t => t.status !== 'passed').map(t => t.error))];
  if (green === SCREEN_RUNS) runs.forEach(t => records.push(...t.steps));
  else { fs.rmSync(r.file, { force: true }); r.file = null; }
}
if (!DRY) { remember(memory, records, 'setup'); saveMemory(memory); }

// ---------- Report ----------
const accepted = results.filter(r => r.file);
const lines = [
  `# Setup report${DRY ? ' (dry run)' : ''} (${runId})`,
  '',
  `Plan: \`${PLAN}\` · Generated tests: \`${OUT}/\``,
  '',
  DRY
    ? 'Dry run: every element and locator was found on the page, but nothing was typed or clicked.'
    : `**${accepted.length} of ${results.length} journey(s) became tests.** ${Object.keys(memory.entries).length} elements are in element memory.`,
  '',
  ...(DRY ? [] : [
    '## Journeys and gates',
    '',
    table(['Journey', ...GATE_NAMES, 'Result'], results.map(r => [r.journey.title, ...GATE_NAMES.map(name => {
      const g = r.gates.find(x => x[0] === name);
      return g ? `${g[1] ? '✅' : '❌'} ${g[2] || ''}`.trim() : '—';
    }), r.file ? `\`${path.basename(r.file)}\`` : 'rejected'])),
    '',
  ]),
  ...results.flatMap(r => [
    `## ${r.journey.title}: step by step`,
    '',
    table(['#', 'Plan step', 'Found', 'Locator', 'Grade', 'Note'], r.journey.steps.map((s, i) => {
      if (s.kind === 'question') return [i + 1, s.text, '❓ needs a person', '—', '—', 'skipped'];
      const d = r.result.diary.find(x => x.step === s);
      if (!d) {
        const failedHere = r.result.diary.length === r.journey.steps.filter((x, k) => k < i && x.kind !== 'question').length;
        return [i + 1, s.line, failedHere ? '❌' : '—', '—', '—', failedHere ? r.result.error : 'not reached'];
      }
      if (!d.recipe) return [i + 1, s.line, '✅', s.kind === 'open' ? '—' : 'whole page', '—', d.dry && s.kind === 'expect-page' ? 'not checked in a dry run' : ''];
      const code = recipeToCode(d.recipe).replace(/^page\./, '');
      return [i + 1, s.line, `✅ ${d.el.role} "${d.el.name}"`, `\`${code}\``, gradeLocator(code).grade, d.note || ''];
    })),
    '',
    ...(r.screenErrors?.length ? ['Stability screen failures:', '', ...r.screenErrors.map(e => `- ${e}`), ''] : []),
  ]),
];
const reportFile = path.join('reports', `setup-${DRY ? 'dry-' : ''}${path.basename(PLAN, '.md')}-${runId}.md`);
fs.mkdirSync('reports', { recursive: true });
fs.writeFileSync(reportFile, lines.join('\n'));
console.log(`\nSetup ${DRY ? 'dry run ' : ''}done${DRY ? '' : `: ${accepted.length}/${results.length} journeys accepted`}. Report: ${reportFile}`);
