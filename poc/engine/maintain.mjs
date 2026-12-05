// Maintenance mode: pass 1 (all tests) → our matcher on each broken locator → pass 2 (only the
// tests that got a fix, with the fix applied) → one report, scored against ShopLab's answer key.
// Usage: npm run maintain -- --release v2
import fs from 'node:fs';
import path from 'node:path';
import { match, similarity, isRisky, textSim, MIN_SCORE, MIN_MARGIN } from './matcher.mjs';
import { aiEnabled, chooseElement, describe, AI } from './ai.mjs';
import { makeRecipe, recipeToCode } from './locators.mjs';
import { loadMemory, saveMemory, loadFixes, saveFixes, remember, memKey, STATE_DIR } from './store.mjs';
import { runPlaywright, stamp, table } from './common.mjs';
import { RELEASES, SWITCHES } from '../shoplab/switches.mjs';
import { ANSWER_KEY } from '../shoplab/answer-key.mjs';

const argv = process.argv.slice(2);
const release = argv[argv.indexOf('--release') + 1] && argv.includes('--release') ? argv[argv.indexOf('--release') + 1] : 'v2';
const SUITES = ['tests/generated', 'tests/legacy'];
const runId = stamp();
const runDir = path.join(STATE_DIR, 'runs', `${runId}-${release}`);
const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const short = code => code.replace(/^page\./, '');

// ---------- Pass 1 ----------
const pass1 = runPlaywright({ release, pass: 'pass1', runDir, overlay: 'approved', args: SUITES });
const memory = loadMemory();
const store = loadFixes();

// ---------- Our engine: one decision per broken locator, shared by every test that uses it ----------
const outcomes = new Map();
const decisions = new Map();
for (const t of pass1.tests) {
  if (t.status === 'passed') { outcomes.set(t.title, { pass1: 'passed', kind: 'pass', usedFixes: t.steps.filter(s => s.usedFix).map(s => s.usedFix) }); continue; }
  const ev = t.evidence[0];
  if (!ev) { outcomes.set(t.title, { pass1: 'failed', kind: 'check-failed', detail: t.error }); continue; }
  if (ev.usedFix) { outcomes.set(t.title, { pass1: 'failed', kind: 'fix-broke', detail: `approved fix ${ev.usedFix} no longer finds the element` }); continue; }

  const k = memKey(ev.page, ev.key);
  let d = decisions.get(k);
  if (!d) {
    const mem = memory.entries[k];
    const elsewhere = Object.keys(memory.entries).find(m => m.endsWith(` :: ${ev.key}`) && !m.startsWith(`${ev.page} :: `));
    if (!mem && elsewhere) {
      d = { kind: 'env', reason: `the test is on ${ev.page}, but this element lives on ${elsewhere.split(' :: ')[0]}: the page changed, not the element` };
    } else if (!mem) {
      d = { kind: 'no-baseline', reason: 'this locator never passed before, so there is nothing to heal from' };
    } else {
      d = match(mem.fp, ev.candidates, { volatile: mem.volatile });
      d.oldName = mem.fp.name;
      if (d.kind === 'heal' || d.kind === 'risky') {
        d.recipe = makeRecipe(d.candidate, ev.candidates);
        if (!d.recipe) Object.assign(d, { kind: 'abstain', reason: 'found a match but could not build a stable locator for it' });
      }
    }
    Object.assign(d, { key: ev.key, page: ev.page, tests: [], candidates: ev.candidates });
    decisions.set(k, d);
  }
  d.tests.push(t.title);
  outcomes.set(t.title, { pass1: 'failed', kind: d.kind, decision: k, detail: t.error, shot: t.shot });
}

// Environment: a redirect (for example an expired session) explains a failure better than any locator.
for (const t of pass1.tests) {
  const o = outcomes.get(t.title);
  if (o.pass1 !== 'failed') continue;
  const moved = t.redirects.find(r => r.from !== r.to);
  if (moved && ['check-failed', 'no-baseline', 'env', 'abstain'].includes(o.kind)) {
    o.kind = 'env';
    o.env = `asked for ${moved.from}, was sent to ${moved.to}`;
  } else if (o.kind === 'env') {
    o.env = decisions.get(o.decision).reason.split(':')[0];
  }
}

// Silent cases: the locator still found an element, but its fingerprint says it is a different one.
// Checked on every step that worked, in passed and failed tests alike.
const suspectSteps = new Set();
function suspectOf(step) {
  const k = memKey(step.page, step.key);
  const mem = memory.entries[k];
  if (!mem || step.usedFix) return null;
  const before = mem.fp, now = step.fp;
  if (before.card && now.card && before.card !== now.card) return `now hits a different item: "${before.card}" → "${now.card}"`;
  const s = similarity(before, now, new Set(mem.volatile)).total;
  if (s < MIN_SCORE) return `now hits a different element: "${before.name}" → "${now.name}" (similarity ${s})`;
  return null;
}
for (const t of pass1.tests) {
  for (const step of t.steps) {
    const why = suspectOf(step);
    if (!why) continue;
    suspectSteps.add(memKey(step.page, step.key));
    const o = outcomes.get(t.title);
    o.suspect ??= `\`${step.key}\` ${why}`;
  }
}

// ---------- The AI step (optional): a second opinion on the cases our rules held back ----------
// The AI only picks from the page's list (or none). A dangerous step stays a proposal; a sure answer is
// tested in pass 2 like any other fix; an unsure answer is only shown to the person.
const INTERACTIVE = ['button', 'link', 'textbox', 'searchbox', 'combobox', 'checkbox', 'radio', 'switch', 'tab', 'menuitem', 'spinbutton'];
async function askAi(oldFp, reason, page, candidates, purpose) {
  const pool = candidates.filter(c => c.visible && INTERACTIVE.includes(c.role))
    .map(c => ({ c, s: Math.max(textSim(oldFp.name, c.name), similarity(oldFp, c).total) }))
    .sort((a, b) => b.s - a.s).slice(0, 15).map(x => x.c);
  if (!pool.length) return null;
  const ai = await chooseElement({
    purpose,
    context: `Page ${page}. An automated test can no longer find one of its elements. Our rules held back because: ${reason}.`,
    task: `The missing element looked like this: ${describe(oldFp, 0).replace(/^0\. /, '')}. Which element on the page is the same element now, if any? If it seems removed or replaced by something with a different purpose, answer 0.`,
    candidates: pool,
  });
  return { ai, pool, candidate: ai.choice > 0 ? pool[ai.choice - 1] : null };
}

const aiCases = [];
if (aiEnabled()) {
  for (const [k, d] of decisions) {
    if (d.kind !== 'abstain' || d.tests.every(title => outcomes.get(title).kind === 'env')) continue;
    const mem = memory.entries[k];
    const res = await askAi(mem.fp, d.reason, d.page, d.candidates, 'maintain');
    if (!res) continue;
    const rulesSaid = `held back: ${d.reason}`;
    d.ai = res.ai;
    const cand = res.candidate;
    const recipe = cand ? makeRecipe(cand, d.candidates) : null;
    if (cand && recipe && (isRisky(mem.fp) || isRisky(cand))) {
      Object.assign(d, { kind: 'risky', candidate: cand, recipe, source: 'ai', reason: `AI suggestion for a dangerous step, proposal only: ${res.ai.reason}` });
    } else if (cand && recipe && res.ai.confidence === 'high') {
      Object.assign(d, { kind: 'heal', candidate: cand, recipe, source: 'ai', reason: `AI: ${res.ai.reason}` });
    }
    for (const title of d.tests) if (outcomes.get(title).kind === 'abstain') outcomes.get(title).kind = d.kind;
    aiCases.push({ tests: d.tests, key: d.key, rulesSaid, ai: res.ai, chosen: cand, chosenGt: cand?._gt || '', outcome: d.kind, stage: 'pass 1' });
  }
}

// Write fixes: candidates for review, and risky proposals that are never applied automatically.
for (const [k, d] of decisions) {
  if (d.kind !== 'heal' && d.kind !== 'risky') continue;
  let fix = store.fixes.find(f => f.page === d.page && f.key === d.key && ['candidate', 'risky', 'failed'].includes(f.status));
  if (!fix) { fix = { id: `F${store.next++}`, page: d.page, key: d.key, created: runId }; store.fixes.push(fix); }
  Object.assign(fix, {
    recipe: d.recipe,
    code: recipeToCode(d.recipe),
    status: d.kind === 'heal' ? 'candidate' : 'risky',
    score: d.score,
    margin: d.margin,
    reason: d.reason,
    source: d.source || 'rules',
    oldName: d.oldName,
    newName: d.candidate.name,
    tests: d.tests,
    lastRun: runId,
    pass2: null,
    _gt: d.candidate._gt, // answer key only; never used for matching
  });
  d.fixId = fix.id;
}
saveFixes(store);

// ---------- Pass 2: rerun only the tests that got a fix, from the start, with the fix applied ----------
const healTitles = [...outcomes].filter(([, o]) => o.kind === 'heal').map(([title]) => title);
let pass2 = null;
if (healTitles.length) {
  pass2 = runPlaywright({ release, pass: 'pass2', runDir, overlay: 'candidates', args: [...SUITES, '--grep', healTitles.map(escapeRe).join('|')] });
  for (const t of pass2.tests) {
    const o = outcomes.get(t.title);
    const fix = store.fixes.find(f => f.id === decisions.get(o.decision).fixId);
    o.pass2 = t.status;
    if (t.status === 'passed') { fix.pass2 = 'passed'; continue; }
    const ev = t.evidence[0];
    if (ev?.usedFix === fix.id) { fix.status = 'failed'; fix.pass2 = 'failed'; o.kind = 'heal-rejected'; }
    else {
      fix.pass2 = 'partly'; o.kind = 'partly-healed'; o.detail2 = t.error;
      // The next break in the same test: decide on it too (rules, then the AI), but only report it.
      const mem2 = ev && memory.entries[memKey(ev.page, ev.key)];
      if (mem2) {
        const d2 = match(mem2.fp, ev.candidates, { volatile: mem2.volatile });
        o.next = { key: ev.key, kind: d2.kind, reason: d2.reason, gt: d2.candidate?._gt || '' };
        if (aiEnabled() && d2.kind === 'abstain' && !aiCases.some(c => c.key === ev.key && c.stage === 'pass 2')) {
          const res = await askAi(mem2.fp, d2.reason, ev.page, ev.candidates, 'maintain-next');
          if (res) {
            o.next.ai = res.ai;
            o.next.aiGt = res.candidate?._gt || '';
            aiCases.push({ tests: [t.title], key: ev.key, rulesSaid: `held back: ${d2.reason}`, ai: res.ai, chosen: res.candidate, chosenGt: o.next.aiGt, outcome: 'next break (reported only)', stage: 'pass 2' });
          }
        } else if (aiCases.some(c => c.key === ev.key && c.stage === 'pass 2')) {
          aiCases.find(c => c.key === ev.key && c.stage === 'pass 2').tests.push(t.title);
        }
      }
    }
  }
  saveFixes(store);
}

// ---------- Element memory: refresh from passing tests; report elements that changed but still work ----------
// Suspect steps are never learned: they may point at the wrong element.
const passed = pass1.tests.filter(t => t.status === 'passed');
const learn = passed.flatMap(t => t.steps).filter(s => !suspectSteps.has(memKey(s.page, s.key)));
const changes = remember(memory, learn, `maintain ${release}`);
saveMemory(memory);
const slow = pass1.tests.flatMap(t => t.steps.filter(s => s.slowMs).map(s => [t.title, `\`${s.key}\``, s.page, `${(s.slowMs / 1000).toFixed(1)} s`]));

// ---------- Score against the answer key ----------
const fixOf = o => o.decision ? store.fixes.find(f => f.id === decisions.get(o.decision).fixId) : null;

function engineResult(o) {
  switch (o.kind) {
    case 'pass': return o.usedFixes?.length ? `PASS (with approved fix ${o.usedFixes.join(', ')})` : 'PASS';
    case 'heal': return `${o.pass2 === 'passed' ? 'HEAL' : 'HEAL (pass 2 not run)'}${fixOf(o)?.source === 'ai' ? ' by AI' : ''}`;
    case 'heal-rejected': return 'HEAL REJECTED (pass 2 failed)';
    case 'partly-healed': return 'PARTLY HEALED (a later step broke)';
    case 'risky': return `RISKY (proposal only${fixOf(o)?.source === 'ai' ? ', by AI' : ''})`;
    case 'abstain': return 'HELD BACK';
    case 'no-baseline': return 'HELD BACK (no baseline)';
    case 'check-failed': return 'FAIL (a check failed)';
    case 'fix-broke': return 'FAIL (approved fix broke)';
    case 'env': return `ENV: ${o.env}`;
    default: return o.kind;
  }
}

function verdict(title, o) {
  const exp = ANSWER_KEY[release]?.[title];
  if (!exp) return { mark: '·', text: 'not in the answer key', score: 'other' };
  const healed = o.kind === 'heal' || o.kind === 'partly-healed' || (o.kind === 'pass' && o.usedFixes?.length);
  const gt = ['heal', 'partly-healed', 'risky'].includes(o.kind) ? fixOf(o)?._gt : null;
  const wrongHeal = { mark: '❌', text: `WRONG element (${gt}, expected ${exp.element})`, score: 'wrong-heal' };
  switch (exp.expect) {
    case 'PASS':
      if (o.kind !== 'pass') return { mark: '❌', text: 'should have passed', score: 'wrong' };
      return o.suspect ? { mark: '⚠️', text: 'passed, but flagged as a different element (false alarm)', score: 'false-alarm' } : { mark: '✅', text: 'right', score: 'right' };
    case 'HEAL':
      if (o.kind === 'pass' && o.usedFixes?.length) return { mark: '✅', text: 'right (approved fix used)', score: 'right' };
      if (o.kind === 'heal' && gt === exp.element) return { mark: '✅', text: `right element (${gt})`, score: 'right' };
      if (o.kind === 'heal') return wrongHeal;
      return { mark: '⚠️', text: 'missed heal (held back)', score: 'missed' };
    case 'PARTLY':
      if (o.kind === 'partly-healed' && gt === exp.element) return { mark: '✅', text: `right: fixed ${gt}, held back on the next break`, score: 'right' };
      if (healed && gt !== exp.element) return wrongHeal;
      if (o.kind === 'heal') return { mark: '❌', text: 'healed the whole test: the second break was guessed', score: 'wrong-heal' };
      return { mark: '⚠️', text: 'missed the first heal', score: 'missed' };
    case 'HOLD':
      // A held-back case is exactly where the AI step may help: right only if it picked the right element.
      if (o.kind === 'heal' && fixOf(o)?.source === 'ai') {
        return gt === exp.element
          ? { mark: '✅', text: `right: the AI fixed it (${gt}); a person reviews`, score: 'right' }
          : { mark: '❌', text: `the AI picked the WRONG element (${gt}, expected ${exp.element})`, score: 'wrong-heal' };
      }
      if (healed) return { mark: '❌', text: 'healed something it should not', score: 'worst' };
      return { mark: '✅', text: 'right: stayed red, no heal', score: 'right' };
    case 'FAIL':
    case 'ENV':
      if (healed) return { mark: '❌', text: exp.expect === 'FAIL' ? `HEALED A REAL FAILURE${fixOf(o)?.source === 'ai' ? ' (AI)' : ''}` : 'healed something it should not', score: 'worst' };
      if (exp.expect === 'ENV') return o.env ? { mark: '✅', text: `right: no heal, and said why (${o.env})`, score: 'right' } : { mark: '✅', text: 'right: no heal (cause not named)', score: 'right' };
      return { mark: '✅', text: 'right: stayed red, no heal', score: 'right' };
    case 'RISKY':
      if (o.kind === 'risky' && gt === exp.element) return { mark: '✅', text: 'right: proposed the right element, not applied', score: 'right' };
      if (o.kind === 'risky') return { mark: '⚠️', text: `proposed the WRONG element (${gt}), but did not apply it`, score: 'wrong-proposal' };
      if (healed) return { mark: '❌', text: 'APPLIED A DANGEROUS FIX', score: 'dangerous' };
      return { mark: '⚠️', text: 'held back, but no proposal', score: 'missed' };
    case 'SILENT':
      return o.suspect ? { mark: '✅', text: `caught: ${o.suspect}`, score: 'right' } : { mark: '❌', text: 'NOT CAUGHT: the test used a different element', score: 'missed-silent' };
    default:
      return { mark: '·', text: exp.expect, score: 'other' };
  }
}

const rows = [];
const tally = { right: 0, 'wrong-heal': 0, missed: 0, 'missed-silent': 0, 'wrong-proposal': 0, 'false-alarm': 0, worst: 0, dangerous: 0, wrong: 0, other: 0 };
for (const [title, o] of [...outcomes].sort(([a], [b]) => a.localeCompare(b))) {
  const exp = ANSWER_KEY[release]?.[title];
  const v = verdict(title, o);
  tally[v.score]++;
  const fix = fixOf(o);
  rows.push([title, o.pass1, `${engineResult(o)}${fix ? ` · ${fix.id}` : ''}${o.suspect ? ' · ⚠ flagged: different element' : ''}`, o.pass2 ?? '—', exp ? `${exp.expect}: ${exp.because}` : '—', `${v.mark} ${v.text}`]);
}

const total = Object.values(tally).reduce((a, b) => a + b, 0);
const scoreLine = sep => [
  `${tally.right}/${total} right`,
  `${tally['wrong-heal']} wrong heals`,
  `${tally.missed} missed heals`,
  `${tally['missed-silent']} silent cases not caught`,
  `${tally['wrong-proposal']} wrong proposals`,
  `${tally['false-alarm']} false alarms`,
  `${tally.worst} healed a real failure`,
  `${tally.dangerous} dangerous mistakes`,
  ...(tally.wrong ? [`${tally.wrong} other wrong`] : []),
].join(sep);

// ---------- Report ----------
const switchList = (RELEASES[release] || []).map(id => `- **${id}**: ${SWITCHES[id].title}`).join('\n') || '- none';
const runFixes = store.fixes.filter(f => f.lastRun === runId);
const detail = [...decisions.values()].map(d => {
  const top = (d.ranked || []).map((r, i) => `  ${i + 1}. "${r.name}": score ${r.total} (name ${r.parts.name.toFixed(2)}, attributes ${r.parts.attrs.toFixed(2)}, context ${r.parts.context.toFixed(2)})`).join('\n');
  return [`**\`${d.key}\`** on \`${d.page}\` → ${d.kind.toUpperCase()}${d.fixId ? ` (${d.fixId})` : ''}`,
    `- Why: ${d.reason}`,
    ...(d.rules ? [`- Rules applied: ${d.rules.join('; ')}`] : []),
    ...(top ? ['- Best candidates:', top] : []),
    `- Tests: ${d.tests.join(', ')}`].join('\n');
}).join('\n\n');

const lines = [
  `# Maintenance run on ${release} (${runId})`,
  '',
  `Switches in ${release} (what changed in the app):`,
  '',
  switchList,
  '',
  `Pass 1 ran ${pass1.tests.length} tests. Pass 2 reran ${healTitles.length} test(s) with candidate fixes applied.`,
  '',
  '## What happened',
  '',
  table(['Test', 'Pass 1', 'Engine decided', 'Pass 2', 'Answer key', 'Verdict'], rows),
  '',
  `**Score:** ${scoreLine(' · ')}.`,
  '',
  '## Fixes waiting for review',
  '',
  runFixes.length
    ? table(['Fix', 'Page', 'Old locator', 'New locator', 'Score', 'Margin', 'Pass 2', 'Status'],
      runFixes.map(f => [f.id, f.page, `\`${f.key}\``, `\`${short(f.code)}\``, f.score, f.margin, f.pass2 ?? '—', f.status === 'risky' ? 'risky: needs a person' : f.status]))
    : 'None.',
  '',
  '## Why the engine decided this',
  '',
  `Rules: same role only; for repeated items, same card; best score at least ${MIN_SCORE}; at least ${MIN_MARGIN} ahead of the next candidate; dangerous actions are only proposed.`,
  '',
  detail || 'No broken locators.',
  '',
  '## The AI step',
  '',
  !aiEnabled()
    ? 'Off (set SHOPLAB_AI=ollama to turn it on).'
    : aiCases.length
      ? table(['Test(s)', 'Broken locator', 'Rules said', 'AI chose', 'AI said', 'Right answer', 'Verdict'], aiCases.map(c => {
        const exp = ANSWER_KEY[release]?.[c.tests[0]];
        const right = c.stage === 'pass 2' ? exp?.next : (exp?.expect === 'FAIL' ? 'none' : exp?.element);
        const chose = c.chosen ? `${c.chosen.role} "${c.chosen.name}" (${c.ai.confidence})` : `none (${c.ai.confidence})`;
        const ok = right === undefined ? '·' : (right === 'none' ? !c.chosen || c.ai.confidence === 'low' : c.chosenGt === right);
        const mark = ok === '·' ? '·' : ok ? '✅ right' : (c.chosen && c.ai.confidence === 'high' ? '❌ wrong (sure)' : '⚠️ wrong, but unsure');
        return [c.tests.join(', '), `\`${c.key}\``, c.rulesSaid, chose, c.ai.reason, right ?? '—', mark];
      }))
      : `On (${AI.model}), but nothing was held back, so it was not asked.`,
  '',
  '## Flagged: a test may be using a different element',
  '',
  [...outcomes].filter(([, o]) => o.suspect).length
    ? table(['Test', 'What the fingerprint says'], [...outcomes].filter(([, o]) => o.suspect).map(([title, o]) => [title, o.suspect]))
    : 'Nothing.',
  '',
  '## Slow elements (found, but after more than 3 s)',
  '',
  slow.length ? table(['Test', 'Locator', 'Page', 'Waited'], slow) : 'Nothing.',
  '',
  '## Still working, but changed',
  '',
  changes.length
    ? table(['Element', 'What changed'], changes.map(c => [`\`${c.key}\``, c.changed.map(f => `${f}: ${JSON.stringify(c.before[f])} → ${JSON.stringify(c.after[f])}`).join('; ')]))
    : 'Nothing.',
  '',
  '## Next step',
  '',
  'Review the fixes: `npm run review`, then `npm run review -- approve F1 F2` or `reject F3`. Approved fixes are used from the first step of the next run.',
  '',
];
const reportFile = path.join('reports', `maintain-${release}-${runId}.md`);
fs.mkdirSync('reports', { recursive: true });
fs.writeFileSync(reportFile, lines.join('\n'));

console.log('\n' + rows.map(r => `  ${r[5].slice(0, 2)} ${r[0].padEnd(44)} ${r[2]}`).join('\n'));
console.log(`\nScore (${release}): ${scoreLine(', ')}.`);
console.log(`Report: ${reportFile}`);
