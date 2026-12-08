#!/usr/bin/env node
// Runs playbook tests the way CI does. Agents use this instead of `cd playbook && SHOPLAB_RELEASE=… npx playwright test`,
// because Claude Code blocks commands that start with `cd` chains or VAR=value settings unless someone approves them.
//
//   node playbook/tools/run-tests.mjs --tests=STORY-001 --out=playbook/runs/STORY-001/results
//   node playbook/tools/run-tests.mjs --tests=STORY-001 --grep="TC-003"     (rerun one test)
//   node playbook/tools/run-tests.mjs --tests=STORY-001 --list              (check that the specs compile)
//
// --tests     a folder in playbook/tests, or "all" (required)
// --out       where results.json, junit.xml and html/ go; screenshots and traces of failed tests are copied to <out>/evidence/
//             (default: playbook/test-results/latest, and nothing is copied)
// --grep      only tests whose title contains this text
// --list      list the tests without running them
// --release / --switches   the ShopLab version. Default: SHOPLAB_RELEASE / SHOPLAB_SWITCHES, which the console sets, else v1.
//
// Playwright starts its own ShopLab on port 4110 (not needed for a story that tests another website, see sites.json).
// The exit code is Playwright's: 1 means a test failed.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PLAYBOOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.dirname(PLAYBOOK);

const opts = {};
for (const a of process.argv.slice(2)) {
  const m = a.match(/^--([\w-]+)(?:=(.*))?$/s);
  if (!m) fail(`Unexpected argument "${a}". Options look like --tests=STORY-001.`);
  opts[m[1]] = m[2] ?? true;
}

function fail(msg) {
  console.error(`✗ ${msg}`);
  process.exit(2);
}

const tests = String(opts.tests || '');
const release = String(opts.release && opts.release !== true ? opts.release : process.env.SHOPLAB_RELEASE || 'v1');
const switches = String(opts.switches && opts.switches !== true ? opts.switches : process.env.SHOPLAB_SWITCHES || '');
const grep = opts.grep && opts.grep !== true ? String(opts.grep) : '';
const list = opts.list === true;

if (!tests) fail('Missing --tests (a folder in playbook/tests, for example STORY-001, or "all").');
if (!/^[A-Za-z0-9_-]+$/.test(tests)) fail(`Bad test folder "${tests}". Use letters, digits, - and _ only.`);
if (tests !== 'all' && !fs.existsSync(path.join(PLAYBOOK, 'tests', tests))) fail(`No tests found in playbook/tests/${tests}.`);
if (!['v1', 'v2', 'v3', 'v4'].includes(release)) fail(`Bad release "${release}". Use v1, v2, v3 or v4.`);
if (!/^[A-Za-z0-9,]*$/.test(switches)) fail(`Bad switches "${switches}". Use a comma-separated list such as B01,CX9.`);
if (opts.out === true) fail('--out needs a folder, for example --out=playbook/runs/STORY-001/results');

const outDir = opts.out ? path.resolve(ROOT, String(opts.out)) : null;
if (outDir && !outDir.startsWith(ROOT + path.sep)) fail('--out must be a folder inside the project.');

const args = ['playwright', 'test'];
if (tests !== 'all') args.push(`tests/${tests}`);
if (grep) args.push(`--grep=${grep}`);
if (list) args.push('--list');

const env = { ...process.env, SHOPLAB_RELEASE: release, SHOPLAB_SWITCHES: switches };
if (outDir) env.PLAYBOOK_RESULTS_DIR = outDir;

// A story for another website names it in tests/<STORY-ID>/site.json; its tests run against that site, not ShopLab.
const marker = path.join(PLAYBOOK, 'tests', tests, 'site.json');
const siteKey = tests !== 'all' && fs.existsSync(marker) ? JSON.parse(fs.readFileSync(marker, 'utf8')).site : '';
const site = siteKey ? JSON.parse(fs.readFileSync(path.join(PLAYBOOK, 'sites.json'), 'utf8'))[siteKey] : null;
const appLabel = site ? `${site.name} (${site.url})` : `ShopLab ${release}${switches ? ` + ${switches}` : ''}`;

console.log(`${list ? 'Listing' : 'Running'} ${tests === 'all' ? 'all tests' : `tests/${tests}`}${grep ? ` matching "${grep}"` : ''} on ${appLabel}` +
  (outDir && !list ? `; results → ${path.relative(ROOT, outDir)}/` : ''));

const res = spawnSync('npx', args, { cwd: PLAYBOOK, env, stdio: 'inherit' });
if (res.error) fail(`Could not start Playwright: ${res.error.message}`);

// Copy screenshots, traces and videos of failed tests next to the results.
const artifacts = path.join(PLAYBOOK, 'test-results', 'artifacts');
if (outDir && !list && fs.existsSync(artifacts) && fs.readdirSync(artifacts).length) {
  const evidence = path.join(outDir, 'evidence');
  fs.rmSync(evidence, { recursive: true, force: true });
  fs.cpSync(artifacts, evidence, { recursive: true });
  console.log(`Evidence of failed tests copied to ${path.relative(ROOT, evidence)}/`);
}
process.exit(res.status ?? 1);
