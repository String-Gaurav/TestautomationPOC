#!/usr/bin/env node
// Runs a story's Playwright tests on GitHub Actions and brings the result back.
//
//   node playbook/tools/github-run.mjs --story=STORY-001 --release=v1 --switches=B01,CX9 --out=playbook/runs/STORY-001/results/github
//
// What it does:
// 1. Makes a commit of the current playbook/ and poc/shoplab/ files (tests, page objects, locators, the app).
//    It doesn't touch your working folder, your current branch or main.
// 2. Pushes that commit to the branch playbook/<story> on GitHub. The tool owns this branch and replaces it each time.
//    Pushing to it doesn't start any other workflow (the push trigger only watches main).
// 3. Starts the "Playbook tests" workflow on that branch, with the story, release and switches.
// 4. Waits for the run, downloads its report and writes summary.md and github.json into --out.
//
// Exit code 0 = the run finished, even if tests failed (failing tests are a normal result).
// Exit code 1 = the run couldn't be done (no GitHub remote, gh not signed in, timeout, …).
//
// Options: --story (required: a folder in playbook/tests, or "all"), --release v1..v4 (default v1),
//          --switches (default none), --out (required), --timeout minutes (default 15), --dry-run (push nothing).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const WORKFLOW = 'playbook.yml';
const ARTIFACT = 'playwright-report';

// ---------- arguments ----------

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) fail(`Unexpected argument "${a}". Options look like --story=STORY-001.`);
    const eq = a.indexOf('=');
    if (eq > 0) { opts[a.slice(2, eq)] = a.slice(eq + 1); continue; }
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith('--')) { opts[a.slice(2)] = next; i++; }
    else opts[a.slice(2)] = true;
  }
  return opts;
}

function fail(msg) {
  console.error(`✗ ${msg}`);
  process.exit(1);
}

const opts = parseArgs(process.argv.slice(2));
const story = String(opts.story || '');
const release = String(opts.release || 'v1');
const switches = opts.switches === true ? '' : String(opts.switches || '');
const timeoutMin = Number(opts.timeout || 15);
const dryRun = opts['dry-run'] === true;

if (!story) fail('Missing --story (a folder in playbook/tests, for example STORY-001, or "all").');
if (!/^[A-Za-z0-9_-]+$/.test(story)) fail(`Bad story name "${story}". Use letters, digits, - and _ only.`);
if (!['v1', 'v2', 'v3', 'v4'].includes(release)) fail(`Bad release "${release}". Use v1, v2, v3 or v4.`);
if (!/^[A-Za-z0-9,]*$/.test(switches)) fail(`Bad switches "${switches}". Use a comma-separated list such as B01,CX9.`);
if (!(timeoutMin > 0 && timeoutMin <= 60)) fail('--timeout must be between 1 and 60 minutes.');
if (!opts.out || opts.out === true) fail('Missing --out (the folder for the downloaded report and summary).');
if (story !== 'all' && !fs.existsSync(path.join(ROOT, 'playbook/tests', story))) fail(`No tests found in playbook/tests/${story}.`);

const outDir = path.resolve(ROOT, String(opts.out));
const rel = p => path.relative(ROOT, p) || '.';
const branch = `playbook/${story}`;

// A story for another website names it in tests/<STORY-ID>/site.json (see playbook/sites.json).
const marker = path.join(ROOT, 'playbook/tests', story, 'site.json');
const siteKey = story !== 'all' && fs.existsSync(marker) ? JSON.parse(fs.readFileSync(marker, 'utf8')).site : '';
const site = siteKey ? JSON.parse(fs.readFileSync(path.join(ROOT, 'playbook/sites.json'), 'utf8'))[siteKey] : null;
const target = site ? `${site.name} (${site.url})` : `ShopLab ${release}${switches ? ` + ${switches}` : ''}`;

// ---------- helpers ----------

function sh(cmd, args, { env, allowFail = false } = {}) {
  try {
    return execFileSync(cmd, args, {
      cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GH_PROMPT_DISABLED: '1', NO_COLOR: '1', ...env },
    }).trim();
  } catch (e) {
    if (allowFail) return null;
    const detail = String(e.stderr || e.stdout || e.message).trim().split('\n').slice(-4).join('\n  ');
    fail(`${cmd} ${args.slice(0, 3).join(' ')} failed:\n  ${detail}`);
  }
}
const git = (args, o) => sh('git', args, o);
const gh = (args, o) => sh('gh', args, o);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const stripAnsi = s => String(s || '').replace(/\x1b\[[0-9;]*m/g, '');
const mmss = ms => `${Math.floor(ms / 60000)}m ${String(Math.round((ms % 60000) / 1000)).padStart(2, '0')}s`;

// ---------- 1. checks ----------

if (git(['rev-parse', '--is-inside-work-tree'], { allowFail: true }) !== 'true') fail('This folder is not a git repository.');
const remote = git(['remote', 'get-url', 'origin'], { allowFail: true });
if (!remote) fail('This repository has no GitHub remote called "origin".');
if (gh(['auth', 'status'], { allowFail: true }) === null) fail('The GitHub CLI is not signed in. Run: gh auth login');

// ---------- 2. commit the current files, without touching the working folder ----------

const head = git(['rev-parse', 'HEAD']);
const tmpIndex = path.join(os.tmpdir(), `playbook-github-run-${process.pid}.index`);
let commit;
let changed = [];
try {
  const env = { GIT_INDEX_FILE: tmpIndex };
  git(['read-tree', 'HEAD'], { env });
  git(['add', '-A', '--', 'playbook', 'poc/shoplab', ':(exclude)playbook/runs', ':(exclude)playbook/defects'], { env });
  const tree = git(['write-tree'], { env });
  if (tree === git(['rev-parse', 'HEAD^{tree}'])) {
    commit = head;
  } else {
    commit = git(['commit-tree', tree, '-p', head, '-m',
      `Playbook ${story}: run on GitHub (${target})\n\nMade by playbook/tools/github-run.mjs. Not on main.`]);
    changed = git(['diff', '--name-status', head, commit]).split('\n').filter(Boolean);
  }
} finally {
  fs.rmSync(tmpIndex, { force: true });
}

console.log(`Commit ${commit.slice(0, 7)} for ${branch}: ${changed.length ? `${changed.length} file(s) not in your last commit` : 'same files as your last commit'}.`);
for (const c of changed.slice(0, 20)) console.log(`  ${c.replace('\t', ' ')}`);
if (changed.length > 20) console.log(`  … and ${changed.length - 20} more`);

if (dryRun) {
  console.log(`Dry run: would push to ${branch} and start "${WORKFLOW}" with tests=${story} release=${release} switches=${switches || '(none)'}. Nothing was pushed.`);
  process.exit(0);
}

// ---------- 3. push and start the workflow ----------

git(['push', '--quiet', 'origin', `+${commit}:refs/heads/${branch}`]);
console.log(`Pushed to ${branch}.`);

const listRuns = () => JSON.parse(gh(['run', 'list', '--workflow', WORKFLOW, '--branch', branch, '--event', 'workflow_dispatch',
  '--limit', '20', '--json', 'databaseId,headSha']) || '[]');
const before = new Set(listRuns().map(r => r.databaseId));

const dispatched = gh(['workflow', 'run', WORKFLOW, '--ref', branch,
  '-f', `tests=${story}`, '-f', `release=${release}`, '-f', `switches=${switches}`]);
let runId = Number((dispatched.match(/\/actions\/runs\/(\d+)/) || [])[1]) || null;
for (let i = 0; !runId && i < 30; i++) {
  await sleep(3000);
  runId = listRuns().find(r => !before.has(r.databaseId) && r.headSha === commit)?.databaseId || null;
}
if (!runId) fail(`Started the workflow, but couldn't find the new run. Look in the Actions tab for branch ${branch}.`);

const view = () => JSON.parse(gh(['run', 'view', String(runId), '--json', 'status,conclusion,url']));
let info = view();
console.log(`GitHub run started: ${info.url}`);

// ---------- 4. wait ----------

const started = Date.now();
let lastNote = 0;
while (info.status !== 'completed') {
  if (Date.now() - started > timeoutMin * 60_000) {
    fail(`The GitHub run didn't finish within ${timeoutMin} minutes. It may still be running: ${info.url}`);
  }
  await sleep(10_000);
  info = view();
  if (Date.now() - lastNote > 30_000) { console.log(`  … ${info.status} (${mmss(Date.now() - started)})`); lastNote = Date.now(); }
}
console.log(`GitHub run finished: ${info.conclusion} after ${mmss(Date.now() - started)}.`);

// ---------- 5. download the report and summarize ----------

const reportDir = path.join(outDir, 'report');
fs.rmSync(reportDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
const downloaded = gh(['run', 'download', String(runId), '-n', ARTIFACT, '-D', reportDir], { allowFail: true }) !== null;

function collectTests(report) {
  const tests = [];
  const walk = (suite, titles) => {
    const here = suite.title && !suite.title.endsWith('.ts') ? [...titles, suite.title] : titles;
    for (const spec of suite.specs || []) {
      for (const t of spec.tests || []) {
        const last = (t.results || []).at(-1) || {};
        const err = (t.results || []).map(r => r.error?.message).filter(Boolean).at(-1);
        tests.push({
          title: [...here, spec.title].join(' › '),
          file: spec.file,
          status: t.status === 'expected' ? 'passed' : t.status === 'unexpected' ? 'failed' : t.status,
          duration: last.duration || 0,
          error: err ? stripAnsi(err).split('\n').filter(l => l.trim()).slice(0, 4).join('\n') : undefined,
        });
      }
    }
    for (const s of suite.suites || []) walk(s, here);
  };
  for (const s of report.suites || []) walk(s, []);
  return tests;
}

const resultsFile = path.join(reportDir, 'results', 'results.json');
const tests = downloaded && fs.existsSync(resultsFile) ? collectTests(JSON.parse(fs.readFileSync(resultsFile, 'utf8'))) : [];
const count = s => tests.filter(t => t.status === s).length;
const stats = { passed: count('passed'), failed: count('failed'), flaky: count('flaky'), skipped: count('skipped') };
const htmlReport = path.join(reportDir, 'results', 'html', 'index.html');

const result = {
  story, release, switches, site: siteKey || 'shoplab', branch, commit, runId, url: info.url, conclusion: info.conclusion,
  finishedAt: new Date().toISOString(), stats, tests,
  report: fs.existsSync(htmlReport) ? rel(htmlReport) : null,
};
fs.writeFileSync(path.join(outDir, 'github.json'), JSON.stringify(result, null, 2) + '\n');

const md = [
  `# GitHub Actions run: ${story} on ${target}`,
  '',
  `- Result: **${info.conclusion}**${tests.length ? ` (${stats.passed} passed, ${stats.failed} failed, ${stats.flaky} flaky, ${stats.skipped} skipped)` : ''}`,
  `- Run: ${info.url}`,
  `- Branch: \`${branch}\` · commit \`${commit.slice(0, 7)}\``,
  result.report ? `- HTML report: \`${result.report}\`` : `- HTML report: not downloaded${downloaded ? '' : ' (no artifact)'}`,
  '',
];
if (tests.length) {
  md.push('| Test | Status | Time |', '|---|---|---|');
  for (const t of tests) md.push(`| ${t.title.replace(/\|/g, '\\|')} | ${t.status} | ${(t.duration / 1000).toFixed(1)} s |`);
  const failed = tests.filter(t => t.error && t.status !== 'passed');
  if (failed.length) {
    md.push('', '## Failures', '');
    for (const t of failed) md.push(`### ${t.title}`, '', '```', t.error, '```', '');
  }
} else {
  md.push('No test results came back. The run probably failed before the tests started: open the run link and read the log.');
}
fs.writeFileSync(path.join(outDir, 'summary.md'), md.join('\n') + '\n');

console.log(tests.length
  ? `GitHub: ${stats.passed} passed, ${stats.failed} failed, ${stats.flaky} flaky, ${stats.skipped} skipped.`
  : 'GitHub: no test results came back.');
console.log(`Summary: ${rel(path.join(outDir, 'summary.md'))}`);
if (!tests.length) process.exit(1);
