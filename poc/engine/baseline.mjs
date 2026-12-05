// Setup mode, Door 2 (existing tests): run them on v1 with the 5-run stability screen,
// save element memory from the passing runs, and grade every locator they use.
import fs from 'node:fs';
import path from 'node:path';
import { gradeLocator, suggestRecipe, recipeToCode } from './locators.mjs';
import { loadMemory, saveMemory, remember, STATE_DIR } from './store.mjs';
import { runPlaywright, stamp, table } from './common.mjs';

const SUITE = 'tests/legacy';
const SCREEN_RUNS = 5;
const runId = stamp();
const runDir = path.join(STATE_DIR, 'runs', `${runId}-baseline`);

const screen = runPlaywright({ release: 'v1', pass: 'baseline', runDir, overlay: 'none', args: [SUITE, `--repeat-each=${SCREEN_RUNS}`, '--retries=0'] });

const titles = [...new Set(screen.tests.map(t => t.title))];
const memory = loadMemory();
const records = [];
const stability = titles.map(title => {
  const runs = screen.tests.filter(t => t.title === title);
  const green = runs.filter(t => t.status === 'passed');
  if (green.length === runs.length) green.forEach(t => records.push(...t.steps));
  return [title, `${green.length}/${runs.length}`, green.length === runs.length ? '✅ stable' : '❌ flaky: no memory saved'];
});
remember(memory, records, 'baseline');
saveMemory(memory);

const seen = new Map();
for (const r of records) if (!seen.has(r.key)) seen.set(r.key, r);
const health = [...seen.values()].map(r => {
  const { grade, why } = gradeLocator(r.key);
  const better = grade === 'weak' || grade === 'medium' ? suggestRecipe(r.fp) : null;
  return [`\`${r.key}\``, r.page, grade, why, better ? `\`${recipeToCode(better).replace(/^page\./, '')}\`` : '—'];
});
const weak = health.filter(h => h[2] === 'weak').length;

const lines = [
  `# Baseline report: existing tests (${runId})`,
  '',
  `Suite: \`${SUITE}\` · App: ShopLab v1 · ${SCREEN_RUNS} runs per test, no retries.`,
  '',
  '## Stability screen',
  '',
  table(['Test', 'Passed', 'Result'], stability),
  '',
  '## Locator health',
  '',
  `${health.length} locators checked: **${weak} weak**. Weak locators still work today, but break easily; a suggested replacement is shown. A person decides whether to change the test.`,
  '',
  table(['Locator in the test', 'Page', 'Grade', 'Why', 'Suggested instead'], health),
  '',
];
const reportFile = path.join('reports', `baseline-${runId}.md`);
fs.mkdirSync('reports', { recursive: true });
fs.writeFileSync(reportFile, lines.join('\n'));
console.log(`\nBaseline done: ${records.length} element fingerprints saved, ${weak} weak locators. Report: ${reportFile}`);
