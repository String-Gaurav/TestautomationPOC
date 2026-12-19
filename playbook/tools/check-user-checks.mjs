#!/usr/bin/env node
// Makes sure the checks a person asked for are never lost on the way from the story to the code.
//
//   node playbook/tools/check-user-checks.mjs --story=STORY-006 --stage=cases     (after test cases are written)
//   node playbook/tools/check-user-checks.mjs --story=STORY-006 --stage=scripts   (after the specs are written)
//
// Where user checks come from: the QA lead lists them in plan.md as "UC-1: …", "UC-2: …" (copied from the
// story's "Validate:" lines, word for word). In test-cases.json each one becomes a check with
// "source": "user" and "ref": "UC-1".
//
// --stage=cases    every UC-n in plan.md has at least one check with that ref, and every user check
//                  has a ref, a JSONPath (or a status) and an operator.
// --stage=scripts  for every user check, the test for its case (the test titled "TC-00X …" in
//                  playbook/tests/<story>/*.spec.ts) contains the check's JSONPath as written, and, for a fixed
//                  expected value, that value too. Status checks need the status number in the test.
// Exit code 1 lists every problem. It changes nothing.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from '../api/jsonpath.mjs';

const PLAYBOOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const opts = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([\w-]+)=(.*)$/s); return m ? [m[1], m[2]] : [a, true]; }));
const fail = msg => { console.error(`✗ ${msg}`); process.exit(2); };
const story = String(opts.story || '');
const stage = String(opts.stage || '');
if (!/^[A-Za-z0-9_-]+$/.test(story)) fail('Give --story=<STORY-ID>.');
if (!['cases', 'scripts'].includes(stage)) fail('Give --stage=cases or --stage=scripts.');

const runDir = path.join(PLAYBOOK, 'runs', story);
const read = f => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null);
const plan = read(path.join(runDir, 'plan.md'));
if (plan == null) fail(`playbook/runs/${story}/plan.md is missing.`);
const casesText = read(path.join(runDir, 'test-cases.json'));
if (casesText == null) fail(`playbook/runs/${story}/test-cases.json is missing.`);
let cases;
try { cases = JSON.parse(casesText); } catch (e) { fail(`test-cases.json is not valid JSON: ${e.message}`); }
if (!Array.isArray(cases)) fail('test-cases.json must be a list of test cases.');

const OPS = ['equals', 'notEquals', 'exists', 'notExists', 'contains', 'matches', 'type', 'length', 'greaterThan', 'lessThan', 'closeTo'];
const problems = [];

// UC-1 … from plan.md (any line that starts a user check: "- UC-1: …", "UC-1 …", "| UC-1 |").
const ucIds = [...new Set([...plan.matchAll(/(?:^|[\s|*-])(UC-\d+)\b\s*[:|–—-]/gm)].map(m => m[1]))];

// Every user check in the cases.
const userChecks = [];
for (const c of cases) {
  for (const [ci, call] of (c.calls || []).entries()) {
    for (const ch of call.checks || []) {
      if (ch.source === 'user') userChecks.push({ tc: c.id, call: call.name || `call ${ci + 1}`, ...ch });
    }
  }
}

for (const ch of userChecks) {
  const where = `${ch.tc} (${ch.call})`;
  if (!ch.ref) problems.push(`${where}: a user check has no "ref" (UC-n).`);
  else if (!ucIds.includes(ch.ref)) problems.push(`${where}: ref ${ch.ref} is not listed in plan.md.`);
  if (ch.status === undefined && !ch.path) problems.push(`${where} ${ch.ref || ''}: a check needs "path" (JSONPath) or "status".`);
  if (ch.path) { try { parse(ch.path); } catch (e) { problems.push(`${where} ${ch.ref || ''}: ${e.message}`); } }
  if (ch.path && !OPS.includes(ch.op)) problems.push(`${where} ${ch.ref || ''}: "op" must be one of ${OPS.join(', ')}.`);
}

if (stage === 'cases') {
  for (const id of ucIds) {
    if (!userChecks.some(ch => ch.ref === id)) problems.push(`${id} from plan.md has no check in test-cases.json (it needs "source": "user", "ref": "${id}").`);
  }
  report(`${ucIds.length} user check(s) in plan.md, ${userChecks.length} in test-cases.json`);
}

// --stage=scripts
const testsDir = path.join(PLAYBOOK, 'tests', story);
const specs = fs.existsSync(testsDir) ? fs.readdirSync(testsDir).filter(f => /\.spec\.ts$/.test(f)) : [];
if (!specs.length) { problems.push(`No specs in playbook/tests/${story}/.`); report(''); }

// The text of each test, keyed by its TC id: from its test( line to the next test( line.
const blocks = {};
for (const f of specs) {
  const src = fs.readFileSync(path.join(testsDir, f), 'utf8');
  const starts = [...src.matchAll(/\btest(?:\.(?:only|skip|fixme|fail))?\(\s*(['"`])(TC-\d+)/g)];
  starts.forEach((m, i) => {
    const text = src.slice(m.index, i + 1 < starts.length ? starts[i + 1].index : src.length);
    blocks[m[2]] = (blocks[m[2]] || '') + text;
  });
}

const literalForms = v => {
  if (typeof v === 'string') return [`'${v.replace(/'/g, "\\'")}'`, `"${v.replace(/"/g, '\\"')}"`, `\`${v}\``];
  if (typeof v === 'number' || typeof v === 'boolean') return [String(v)];
  if (v === null) return ['null'];
  return null; // objects and lists: the reviewer checks those
};

for (const ch of userChecks) {
  const where = `${ch.tc} ${ch.ref || ''}`.trim();
  const block = blocks[ch.tc];
  if (!block) { problems.push(`${where}: no test titled "${ch.tc} …" in playbook/tests/${story}/.`); continue; }
  if (block.match(/\btest\.(skip|fixme)\(/)) problems.push(`${where}: its test is skipped.`);
  if (ch.path) {
    const forms = [`'${ch.path}'`, `"${ch.path}"`, `\`${ch.path}\``];
    if (!forms.some(f => block.includes(f))) problems.push(`${where}: the test does not use the JSONPath ${ch.path} as written (use valueAt(body, ${forms[1]})).`);
  }
  if (ch.status !== undefined && !block.includes(String(ch.status))) problems.push(`${where}: the test never checks status ${ch.status}.`);
  if ('value' in ch && !['exists', 'notExists'].includes(ch.op)) {
    const forms = literalForms(ch.value);
    if (forms && !forms.some(f => block.includes(f))) problems.push(`${where}: the expected value ${JSON.stringify(ch.value)} for ${ch.path} is not in the test.`);
  }
}
report(`${userChecks.length} user check(s) across ${Object.keys(blocks).length} test(s)`);

function report(what) {
  if (problems.length) {
    console.log(`✗ User checks (${stage}): ${problems.length} problem(s)${what ? `. ${what}` : ''}`);
    for (const p of problems) console.log(`  - ${p}`);
    process.exit(1);
  }
  console.log(`✓ User checks (${stage}): all kept. ${what}`);
  process.exit(0);
}
