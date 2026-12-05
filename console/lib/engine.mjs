// The run engine: starts steps when the steps they run after are approved, runs agents
// (live with the Claude CLI, or simulated), waits at approval gates and handles send-backs.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import {
  ROOT, RUNS_DIR, RUN_ID, HttpError, now, readJSON, writeJSON,
  getAgent, getWorkflow, validateWorkflow, ancestorsOf, descendantsOf, listDefects, saveDefects,
} from './store.mjs';
import { SIM_LINES, simulateOutputs } from './simulate.mjs';

export const APP_PORT = Number(process.env.SHOPLAB_PORT || 4100);
export const APP_URL = `http://localhost:${APP_PORT}`;
const CLAUDE_BIN = process.env.CLAUDE_BIN || 'claude';

export const TARGETS = {
  v1: { label: 'ShopLab v1 · clean', env: { SHOPLAB_RELEASE: 'v1', SHOPLAB_SWITCHES: '' } },
  bugs: { label: 'ShopLab v1 + 2 bugs (VAT 16%, no login error)', env: { SHOPLAB_RELEASE: 'v1', SHOPLAB_SWITCHES: 'B01,CX9' } },
  v2: { label: 'ShopLab v2 · UI changes + VAT bug', env: { SHOPLAB_RELEASE: 'v2', SHOPLAB_SWITCHES: '' } },
  v3: { label: 'ShopLab v3 · harder UI changes', env: { SHOPLAB_RELEASE: 'v3', SHOPLAB_SWITCHES: '' } },
  v4: { label: 'ShopLab v4 · slow page, expired session, login bug', env: { SHOPLAB_RELEASE: 'v4', SHOPLAB_SWITCHES: '' } },
};

// ---------- broadcasting (server.mjs plugs in the SSE sender) ----------

let send = () => {};
export function onBroadcast(fn) { send = fn; }

// ---------- state ----------

const runs = new Map();
const procs = new Map(); // `${runId}/${stepId}` → { kill() }
const key = (run, stepId) => `${run.id}/${stepId}`;
const runDir = run => `playbook/runs/${run.id}`;

export function loadRuns() {
  if (!fs.existsSync(RUNS_DIR)) return;
  for (const d of fs.readdirSync(RUNS_DIR)) {
    const run = readJSON(path.join(RUNS_DIR, d, 'run.json'), null);
    if (!run?.id) continue;
    for (const st of Object.values(run.state)) {
      if (st.status === 'running') {
        st.status = 'failed';
        st.error = 'The console was restarted while this step was running. Click Retry.';
      }
    }
    run.title = cleanTitle(run.title);
    updateStatus(run);
    runs.set(run.id, run);
  }
}

// "Title: Shopper logs in" or "# Shopper logs in" → "Shopper logs in"
const cleanTitle = t => String(t || '').replace(/^\s*#+\s*/, '').replace(/^\s*(title|story|user story)\s*:\s*/i, '').trim().slice(0, 80);

function save(run) {
  run.updatedAt = now();
  updateStatus(run);
  writeJSON(path.join(RUNS_DIR, run.id, 'run.json'), run);
  send({ type: 'run', run });
}

function history(run, step, event, note = '') {
  run.history.push({ at: now(), step, event, note });
}

function updateStatus(run) {
  const ss = Object.values(run.state).map(s => s.status);
  run.waiting = ss.filter(s => s === 'awaiting_approval').length;
  run.status = run.stopped ? 'stopped'
    : ss.includes('running') ? 'running'
    : ss.includes('awaiting_approval') ? 'waiting'
    : ss.includes('failed') ? 'failed'
    : ss.every(s => s === 'approved' || s === 'skipped') ? 'done'
    : run.paused ? 'paused' : 'idle';
}

export function listRuns() {
  return [...runs.values()]
    .map(r => ({ id: r.id, title: r.title, status: r.status, waiting: r.waiting, mode: r.mode, target: r.target, createdAt: r.createdAt, paused: !!r.paused }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getRun(id) {
  const run = runs.get(id);
  if (!run) throw new HttpError(404, `No run "${id}".`);
  return run;
}

// ---------- logs ----------

function logFile(run, stepId) { return path.join(RUNS_DIR, run.id, 'logs', `${stepId}.jsonl`); }

function log(run, stepId, text) {
  const entry = { t: now(), text: String(text) };
  const file = logFile(run, stepId);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.appendFileSync(file, JSON.stringify(entry) + '\n');
  send({ type: 'log', runId: run.id, stepId, entry });
}

export function readLog(run, stepId) {
  const file = logFile(run, stepId);
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).slice(-2000).map(l => {
    try { return JSON.parse(l); } catch { return { t: '', text: l }; }
  });
}

// ---------- paths and prompt ----------

function vars(run) {
  const t = TARGETS[run.target] || TARGETS.v1;
  return { storyId: run.id, runDir: runDir(run), appUrl: APP_URL, release: t.env.SHOPLAB_RELEASE, switches: t.env.SHOPLAB_SWITCHES, target: t.label };
}

const fill = (s, v) => String(s || '').replace(/\{\{(\w+)\}\}/g, (m, k) => (k in v ? v[k] : m));

function outputPath(run, out) {
  const o = fill(out, vars(run));
  return /^(playbook|\.github)\//.test(o) ? o : `${runDir(run)}/${o}`;
}

function collectOutputs(run, def) {
  const files = [];
  for (const out of def.outputs || []) {
    const rel = outputPath(run, out);
    const abs = path.join(ROOT, rel);
    if (!fs.existsSync(abs)) { files.push({ path: rel, exists: false }); continue; }
    if (fs.statSync(abs).isDirectory()) {
      const walk = (dir, depth) => {
        for (const f of fs.readdirSync(dir)) {
          if (f.startsWith('.') || files.length > 80) continue;
          const p = path.join(dir, f);
          if (fs.statSync(p).isDirectory()) { if (depth < 4) walk(p, depth + 1); }
          else files.push({ path: path.relative(ROOT, p), exists: true, size: fs.statSync(p).size });
        }
      };
      walk(abs, 0);
    } else {
      files.push({ path: rel, exists: true, size: fs.statSync(abs).size });
    }
  }
  return files;
}

function buildPrompt(run, def) {
  const v = vars(run);
  const st = run.state[def.id];
  const byId = Object.fromEntries(run.steps.map(s => [s.id, s]));
  const ancestors = run.steps.filter(s => ancestorsOf(run.steps, def.id).has(s.id));
  const testEnv = `SHOPLAB_RELEASE=${v.release}${v.switches ? ` SHOPLAB_SWITCHES=${v.switches}` : ''}`;
  const lines = [
    `# Playbook step: ${def.title}`,
    '',
    `- Run: ${run.id}: ${run.title}`,
    `- Run folder: ${v.runDir}/ (paths are relative to the project root, which is your working directory)`,
    `- User story: ${v.runDir}/story.md`,
    `- App under test: ${v.target}, already running at ${APP_URL}`,
    `- Run Playwright tests only with \`node playbook/tools/run-tests.mjs\` from this folder (no \`cd\`, no VAR=value in front). It already uses ${testEnv}.`,
    `- Attempt: ${st.attempt}`,
    '',
    '## Inputs from earlier steps',
    ...(ancestors.length ? ancestors.map(s => `- ${s.title} (${s.agent}): ${(s.outputs || []).map(o => outputPath(run, o)).join(', ') || 'no files'}`) : ['- None. You are the first step.']),
    '',
    '## Outputs you must write',
    ...((def.outputs || []).length ? def.outputs.map(o => `- ${outputPath(run, o)}`) : ['- None declared.']),
    '',
    '## Task',
    fill(def.task, v),
  ];
  if (st.fromSample) {
    lines.push('', '## Earlier files are samples',
      'This run was simulated before it switched to Live. The files already in the run folder from earlier attempts are fixed sample content, not real work. Don\'t reuse them: write your outputs from the story and the inputs of earlier steps.');
  } else if (st.attempt > 1) {
    lines.push('', '## This step ran before',
      `This is attempt ${st.attempt}. Your earlier output files may still be there. Read them first, then update them: they must match the current inputs from earlier steps (those may have changed) and handle every feedback item below. Keep what is still right.`);
  }
  if (st.feedback.length) {
    lines.push('', '## Feedback to address (oldest first; fix all of it)');
    for (const f of st.feedback) {
      lines.push(`- From ${f.auto ? 'the automatic review loop' : 'the human reviewer'} (at step "${byId[f.from]?.title || f.from}"): ${f.text}`);
    }
  }
  // Feedback the human wrote while looking at THIS step's output but sent to an earlier step.
  // The earlier step got it; this step must see it too, or the request gets lost on the way back.
  const raisedHere = run.steps.filter(s => s.id !== def.id)
    .flatMap(s => (run.state[s.id]?.feedback || []).filter(f => f.from === def.id && !f.auto).map(f => ({ ...f, to: s.title })));
  if (raisedHere.length) {
    lines.push('', '## Feedback the human gave on your earlier output',
      'It was sent to an earlier step, which has redone its work. Your output must handle it too:');
    for (const f of raisedHere) lines.push(`- (sent to "${f.to}"): ${f.text}`);
  }
  const humanFeedback = st.feedback.some(f => !f.auto) || raisedHere.length;
  lines.push('', 'When you are done, reply with a 3–6 line summary of what you produced and anything the human should check before approving.'
    + (humanFeedback ? ' Then list each feedback item and say in one line how you handled it.' : ''));
  return lines.join('\n');
}

// ---------- ShopLab (the app under test) ----------

let app = { proc: null, target: null };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function appHealthy() {
  try { return (await fetch(`${APP_URL}/health`, { signal: AbortSignal.timeout(800) })).ok; }
  catch { return false; }
}

export async function appStatus() {
  const running = await appHealthy();
  return {
    running, url: APP_URL, managed: !!app.proc, target: app.target,
    label: app.target ? TARGETS[app.target].label : running ? 'ShopLab (started outside the console)' : 'not running',
  };
}

export async function stopApp() {
  if (app.proc) {
    const p = app.proc;
    app = { proc: null, target: null };
    p.kill();
    for (let i = 0; i < 30 && (await appHealthy()); i++) await sleep(100);
  }
  send({ type: 'app', app: await appStatus() });
}

export async function ensureApp(target) {
  if (!TARGETS[target]) throw new HttpError(400, `Unknown app version "${target}".`);
  if (app.proc && app.target === target && app.proc.exitCode === null) return { note: null };
  if (app.proc) await stopApp();
  if (await appHealthy()) {
    send({ type: 'app', app: await appStatus() });
    return { note: `ShopLab is already running on port ${APP_PORT}, started outside the console. Its version may not be "${TARGETS[target].label}". Stop it to let the console start the right one.` };
  }
  const proc = spawn(process.execPath, ['poc/shoplab/server.mjs'], {
    cwd: ROOT, stdio: 'ignore',
    env: { ...process.env, ...TARGETS[target].env, SHOPLAB_PORT: String(APP_PORT) },
  });
  app = { proc, target };
  proc.on('exit', async () => {
    if (app.proc === proc) { app = { proc: null, target: null }; send({ type: 'app', app: await appStatus() }); }
  });
  for (let i = 0; i < 50 && !(await appHealthy()); i++) await sleep(100);
  send({ type: 'app', app: await appStatus() });
  return { note: null };
}

export function shutdown() {
  for (const p of procs.values()) p.kill();
  if (app.proc) app.proc.kill();
}

// ---------- Claude CLI ----------

let claude = { checked: false, ok: null, message: 'Not checked yet.', checkedAt: null };
export const claudeStatus = () => claude;

export function checkClaude() {
  return new Promise(resolve => {
    const env = { ...process.env };
    delete env.CLAUDECODE; delete env.CLAUDE_CODE_ENTRYPOINT;
    const child = spawn(CLAUDE_BIN, ['-p', '--output-format', 'json', '--no-session-persistence', '--model', 'haiku'], { cwd: ROOT, env });
    let out = '';
    const done = (ok, message) => {
      claude = { checked: true, ok, message, checkedAt: now() };
      send({ type: 'claude', claude });
      resolve(claude);
    };
    const timer = setTimeout(() => { child.kill(); done(false, 'No answer from the claude command within 60 seconds.'); }, 60_000);
    child.stdout.on('data', d => { out += d; });
    child.on('error', e => { clearTimeout(timer); done(false, `Could not start "${CLAUDE_BIN}": ${e.message}`); });
    child.on('close', () => {
      clearTimeout(timer);
      let r = null;
      try { r = JSON.parse(out); } catch { /* not JSON */ }
      if (!r) return done(false, out.trim().slice(0, 300) || 'The claude command gave no answer.');
      if (r.is_error) return done(false, explain(r.result || 'Claude returned an error.'));
      done(true, 'Signed in. Live runs will work.');
    });
    child.stdin.end('Reply with the single word OK.');
  });
}

function explain(msg) {
  return /authenticat|oauth|log ?in|api key/i.test(msg)
    ? `${msg}. Open Terminal, run \`claude\`, type /login and sign in, then click Retry (or Check again).`
    : msg;
}

const short = (s, n = 160) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n) + '…' : t; };

function describeTool(name, input = {}) {
  const rel = p => (p ? path.relative(ROOT, path.resolve(ROOT, p)) : '');
  if (['Read', 'Write', 'Edit', 'NotebookEdit'].includes(name)) return rel(input.file_path || input.notebook_path);
  if (name === 'Bash') return short(input.command, 200);
  if (name === 'Glob' || name === 'Grep') return short(input.pattern);
  return short(JSON.stringify(input), 140);
}

function toolResultText(content) {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) return content.map(c => (c.type === 'text' ? c.text : `[${c.type}]`)).join(' ');
  return JSON.stringify(content ?? '');
}

async function runLive(run, def) {
  const agent = getAgent(def.agent);
  if (!agent) throw new Error(`Agent "${def.agent}" not found in .claude/agents/.`);
  const appInfo = await ensureApp(run.target);
  if (appInfo.note) log(run, def.id, `⚠ ${appInfo.note}`);
  if (run.state[def.id].status !== 'running') return; // stopped while ShopLab was starting

  const prompt = buildPrompt(run, def);
  const allowed = [...agent.tools.filter(t => t !== 'Bash'), ...agent.allowedCommands.map(c => `Bash(${c})`)];
  const args = ['-p', '--agent', agent.name, '--output-format', 'stream-json', '--verbose',
    '--permission-mode', 'acceptEdits', '--no-session-persistence'];
  const model = run.model || agent.model;
  if (model && model !== 'inherit') args.push('--model', model);
  if (allowed.length) args.push('--allowedTools', ...allowed);

  // Test runs (and waiting for GitHub Actions) can take longer than Claude's default 2-minute Bash timeout.
  const env = { BASH_DEFAULT_TIMEOUT_MS: '600000', BASH_MAX_TIMEOUT_MS: '1500000', ...process.env, ...TARGETS[run.target].env, APP_URL };
  delete env.CLAUDECODE; delete env.CLAUDE_CODE_ENTRYPOINT;
  log(run, def.id, `$ claude --agent ${agent.name}${model ? ` --model ${model}` : ''} (allowed: ${allowed.join(', ') || 'none'})`);

  const st = run.state[def.id];
  const raw = fs.createWriteStream(path.join(RUNS_DIR, run.id, 'logs', `${def.id}-attempt${st.attempt}.stream.jsonl`));
  const child = spawn(CLAUDE_BIN, args, { cwd: ROOT, env });
  procs.set(key(run, def.id), { kill: () => child.kill('SIGTERM') });

  let buf = '';
  let result = null;
  const handle = line => {
    raw.write(line + '\n');
    let e;
    try { e = JSON.parse(line); } catch { log(run, def.id, line); return; }
    if (e.type === 'system' && e.subtype === 'init') log(run, def.id, `Session started · model ${e.model}`);
    else if (e.type === 'assistant') {
      for (const b of e.message?.content || []) {
        if (b.type === 'text' && b.text.trim()) log(run, def.id, b.text.trim());
        else if (b.type === 'tool_use') log(run, def.id, `→ ${b.name} ${describeTool(b.name, b.input)}`);
      }
    } else if (e.type === 'user' && Array.isArray(e.message?.content)) {
      for (const b of e.message.content) {
        if (b.type === 'tool_result') log(run, def.id, `${b.is_error ? '✗' : '←'} ${short(toolResultText(b.content), 220)}`);
      }
    } else if (e.type === 'result') result = e;
  };

  await new Promise(resolve => {
    child.stdout.on('data', chunk => {
      buf += chunk;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (line) handle(line);
      }
    });
    child.stderr.on('data', d => { const t = String(d).trim(); if (t) log(run, def.id, `stderr: ${short(t, 400)}`); });
    child.on('error', err => { finish(run, def, { ok: false, error: `Could not start "${CLAUDE_BIN}": ${err.message}` }); resolve(); });
    child.on('close', code => {
      if (buf.trim()) handle(buf.trim());
      raw.end();
      if (!result) finish(run, def, { ok: false, error: `Claude stopped (exit code ${code}) without a result.` });
      else if (result.is_error || result.subtype !== 'success') finish(run, def, { ok: false, error: explain(result.result || result.subtype || 'Claude returned an error.') });
      else finish(run, def, { ok: true, summary: result.result, cost: result.total_cost_usd, turns: result.num_turns });
      resolve();
    });
    child.stdin.end(prompt);
  });
}

function runSimulated(run, def) {
  return new Promise(resolve => {
    const lines = (SIM_LINES[def.agent] || ['Reading inputs…', 'Working on the task…', 'Writing outputs…']).map(l => l.replace('<story>', run.id));
    let i = 0;
    const timer = setInterval(() => {
      if (i < lines.length) { log(run, def.id, lines[i++]); return; }
      clearInterval(timer);
      try {
        const st = run.state[def.id];
        const t = TARGETS[run.target] || TARGETS.v1;
        const summary = simulateOutputs({ run, def, attempt: st.attempt, runDir: runDir(run), targetEnv: t.env, targetLabel: t.label, outputPath: o => outputPath(run, o) });
        finish(run, def, { ok: true, summary, cost: 0, turns: 0 });
      } catch (e) {
        finish(run, def, { ok: false, error: e.message });
      }
      resolve();
    }, 650);
    procs.set(key(run, def.id), { kill: () => { clearInterval(timer); resolve(); } });
  });
}

// ---------- scheduling ----------

function schedule(run) {
  if (!run.stopped && !run.paused) {
    for (const def of run.steps) {
      const st = run.state[def.id];
      if (st.status !== 'pending') continue;
      const ready = def.after.every(d => ['approved', 'skipped'].includes(run.state[d]?.status));
      if (ready) start(run, def);
    }
  }
  save(run);
}

function start(run, def) {
  const st = run.state[def.id];
  Object.assign(st, { status: 'running', attempt: st.attempt + 1, startedAt: now(), endedAt: null, error: null, summary: null, note: null });
  history(run, def.id, 'started', `attempt ${st.attempt}`);
  log(run, def.id, `── Attempt ${st.attempt} · ${run.mode === 'live' ? 'live' : 'simulated'} · agent ${def.agent} ──`);
  const runner = run.mode === 'live' ? runLive : runSimulated;
  runner(run, def).catch(err => finish(run, def, { ok: false, error: err.message }));
}

function finish(run, def, { ok, summary, error, cost, turns }) {
  const st = run.state[def.id];
  if (st.status !== 'running') return; // stopped or sent back meanwhile
  procs.delete(key(run, def.id));
  st.endedAt = now();
  st.outputs = collectOutputs(run, def);
  if (!ok) {
    st.status = 'failed';
    st.error = error;
    log(run, def.id, `✗ ${error}`);
    history(run, def.id, 'failed', short(error, 200));
    return schedule(run);
  }
  st.summary = summary || '';
  if (run.mode === 'live') st.fromSample = false; // its outputs are real work now
  st.cost = (st.cost || 0) + (cost || 0);
  st.turns = turns || 0;
  log(run, def.id, '✓ Finished');

  const lb = def.loopBack;
  if (lb?.to && lb.when && run.state[lb.to]) {
    const file = lb.file ? path.join(ROOT, outputPath(run, lb.file)) : null;
    const text = file && fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : st.summary;
    if (text.includes(lb.when)) {
      if (st.loops < lb.max) {
        st.loops += 1;
        const target = run.steps.find(s => s.id === lb.to);
        history(run, def.id, 'sent back automatically', `to "${target.title}" (${st.loops}/${lb.max}): found "${lb.when}"`);
        log(run, def.id, `↩ Found "${lb.when}". Sending back to "${target.title}" automatically (${st.loops}/${lb.max}).`);
        st.status = 'approved'; // so sendBack resets it like the other later steps
        return sendBack(run, def.id, lb.to, `Found "${lb.when}"${lb.file ? ` in ${outputPath(run, lb.file)}` : ''}. Read it and fix every finding.`, { auto: true });
      }
      st.note = `"${lb.when}" was found again, but the automatic send-back limit (${lb.max}) is reached. Your decision.`;
    }
  }

  if (def.approval && !st.skipGateOnce) {
    st.status = 'awaiting_approval';
    history(run, def.id, 'waiting for approval');
  } else {
    st.status = 'approved';
    history(run, def.id, st.skipGateOnce ? 'done (fix round, no gate)' : 'done');
    afterApprove(run, def);
  }
  st.skipGateOnce = false;
  schedule(run);
}

function kill(run, stepId) {
  const p = procs.get(key(run, stepId));
  if (p) { p.kill(); procs.delete(key(run, stepId)); }
}

function sendBack(run, fromId, toId, text, { auto = false } = {}) {
  const toSt = run.state[toId];
  toSt.feedback.push({ at: now(), from: fromId, auto, text });
  if (auto) toSt.skipGateOnce = true;
  for (const id of [toId, ...descendantsOf(run.steps, toId)]) {
    const s = run.state[id];
    if (s.status === 'running') { kill(run, id); log(run, id, '■ Stopped: an earlier step was sent back.'); }
    if (s.status !== 'skipped' || id === toId) s.status = 'pending';
  }
  schedule(run);
}

function afterApprove(run, def) {
  if (def.onApprove !== 'publish-defects') return;
  const file = path.join(ROOT, outputPath(run, 'defects-draft.json'));
  const drafts = readJSON(file, null);
  if (!Array.isArray(drafts)) { history(run, def.id, 'defects not published', 'defects-draft.json is missing or not a list'); return; }
  const all = listDefects();
  let n = all.reduce((m, d) => Math.max(m, Number(String(d.id).replace(/\D/g, '')) || 0), 0);
  const added = [], dupes = [];
  for (const d of drafts) {
    const title = String(d.title || '').trim();
    if (!title) continue;
    const dup = all.find(x => x.title.toLowerCase() === title.toLowerCase() && !['Closed', 'Fixed'].includes(x.status));
    if (dup) { dupes.push(dup.id); continue; }
    const bug = {
      id: `BUG-${String(++n).padStart(3, '0')}`, status: 'Open', createdAt: now(), run: run.id,
      title, severity: d.severity || 'Major', priority: d.priority || 'Medium', component: d.component || '',
      story: d.story || run.id, testCase: d.testCase || '', release: d.release || TARGETS[run.target]?.label || '',
      steps: Array.isArray(d.steps) ? d.steps : [], expected: d.expected || '', actual: d.actual || '',
      evidence: Array.isArray(d.evidence) ? d.evidence : [], labels: Array.isArray(d.labels) ? d.labels : [],
      simulated: !!d.simulated || run.mode !== 'live',
    };
    all.push(bug);
    added.push(bug.id);
  }
  saveDefects(all);
  history(run, def.id, 'defects published', `${added.length ? added.join(', ') : 'none new'}${dupes.length ? ` · already open: ${dupes.join(', ')}` : ''}`);
  send({ type: 'defects' });
}

// ---------- actions from the page ----------

function nextRunId() {
  let n = 0;
  for (const id of runs.keys()) { const m = id.match(/^STORY-(\d+)$/); if (m) n = Math.max(n, Number(m[1])); }
  return `STORY-${String(n + 1).padStart(3, '0')}`;
}

export function createRun(body) {
  const story = String(body.story || '').trim();
  if (!story) throw new HttpError(400, 'Paste a user story first.');
  const wf = getWorkflow(body.workflow || 'default');
  const errors = validateWorkflow(wf);
  if (errors.length) throw new HttpError(400, `The workflow has problems: ${errors.join(' ')}`);
  for (const s of wf.steps) if (!getAgent(s.agent)) throw new HttpError(400, `Step "${s.title}" uses agent "${s.agent}", which doesn't exist.`);

  let id = String(body.storyId || '').trim().replace(/\s+/g, '-') || nextRunId();
  if (!RUN_ID.test(id)) throw new HttpError(400, 'Story ID: letters, numbers, dashes and underscores only.');
  const base = id;
  for (let i = 2; runs.has(id) || fs.existsSync(path.join(RUNS_DIR, id)); i++) id = `${base}-${i}`;

  const target = TARGETS[body.target] ? body.target : 'v1';
  const mode = body.mode === 'live' ? 'live' : 'simulate';
  const title = cleanTitle(String(body.title || '').trim() || story.split('\n').find(l => l.trim()) || id);
  const run = {
    id, title, createdAt: now(), updatedAt: now(), mode, target,
    model: ['sonnet', 'opus', 'haiku', 'fable'].includes(body.model) ? body.model : '',
    workflowId: wf.id, workflowName: wf.name,
    steps: wf.steps,
    state: Object.fromEntries(wf.steps.map(s => [s.id, { status: 'pending', attempt: 0, loops: 0, feedback: [], outputs: [], cost: 0 }])),
    paused: false, stopped: false, history: [],
  };
  fs.mkdirSync(path.join(RUNS_DIR, id, 'logs'), { recursive: true });
  fs.writeFileSync(path.join(RUNS_DIR, id, 'story.md'), `# ${id}: ${title}\n\n${story}\n`);
  history(run, null, 'run created', `${mode === 'live' ? 'Live' : 'Simulated'} · ${TARGETS[target].label} · workflow "${wf.name}"`);
  runs.set(id, run);
  schedule(run);
  return run;
}

function stepOf(run, stepId) {
  const def = run.steps.find(s => s.id === stepId);
  if (!def) throw new HttpError(404, `No step "${stepId}" in this run.`);
  return { def, st: run.state[stepId] };
}

export function stepAction(run, stepId, action, body = {}) {
  const { def, st } = stepOf(run, stepId);
  switch (action) {
    case 'approve':
      if (st.status !== 'awaiting_approval') throw new HttpError(409, 'This step is not waiting for approval.');
      st.status = 'approved';
      history(run, stepId, 'approved by you', short(body.note || '', 200));
      afterApprove(run, def);
      break;
    case 'reject': {
      if (!['awaiting_approval', 'approved', 'failed'].includes(st.status)) throw new HttpError(409, 'You can send a step back once it has finished.');
      const to = body.target || stepId;
      if (to !== stepId && !ancestorsOf(run.steps, stepId).has(to)) throw new HttpError(400, 'You can only send work back to this step or one before it.');
      const toDef = run.steps.find(s => s.id === to);
      const text = String(body.feedback || '').trim() || 'Please redo this step.';
      history(run, stepId, 'sent back by you', `to "${toDef.title}": ${short(text, 200)}`);
      if (body.live && run.mode !== 'live') {
        // Simulate can't act on feedback. Keep the feedback and redo the whole run with Claude.
        run.state[to].feedback.push({ at: now(), from: stepId, auto: false, text });
        switchToLive(run);
        break;
      }
      return sendBack(run, stepId, to, text);
    }
    case 'retry':
      if (!['failed', 'skipped'].includes(st.status)) throw new HttpError(409, 'Only failed or skipped steps can be retried.');
      st.status = 'pending';
      history(run, stepId, 'retry');
      if (run.stopped) run.stopped = false;
      break;
    case 'skip':
      if (st.status === 'running') kill(run, stepId);
      if (['approved', 'skipped'].includes(st.status)) throw new HttpError(409, 'This step is already finished.');
      st.status = 'skipped';
      history(run, stepId, 'skipped by you');
      break;
    default:
      throw new HttpError(404, `Unknown action "${action}".`);
  }
  schedule(run);
}

export function runAction(run, action) {
  switch (action) {
    case 'pause': run.paused = true; history(run, null, 'paused'); break;
    case 'resume': run.paused = false; run.stopped = false; history(run, null, 'resumed'); break;
    case 'stop':
      run.stopped = true;
      for (const def of run.steps) {
        const st = run.state[def.id];
        if (st.status === 'running') {
          kill(run, def.id);
          st.status = 'failed';
          st.error = 'Stopped by you.';
          st.endedAt = now();
          log(run, def.id, '■ Stopped by you.');
        }
      }
      history(run, null, 'stopped');
      break;
    case 'live': switchToLive(run); break;
    default: throw new HttpError(404, `Unknown action "${action}".`);
  }
  schedule(run);
}

/** A simulated run becomes Live: every step runs again with Claude. Feedback already given is kept. */
function switchToLive(run) {
  if (run.mode === 'live') throw new HttpError(409, 'This run is already Live.');
  run.mode = 'live';
  run.paused = false;
  run.stopped = false;
  for (const def of run.steps) {
    const st = run.state[def.id];
    if (st.status === 'running') kill(run, def.id);
    Object.assign(st, { status: 'pending', skipGateOnce: false, note: null, fromSample: st.attempt > 0 });
  }
  history(run, null, 'switched to Live', 'every step runs again with Claude; your feedback is kept');
}

export function runFiles(run) {
  const base = path.join(RUNS_DIR, run.id);
  const files = [];
  const walk = (dir, depth) => {
    for (const f of fs.readdirSync(dir).sort()) {
      if (f.startsWith('.') || f === 'run.json' || (depth === 0 && f === 'logs')) continue;
      const p = path.join(dir, f);
      if (fs.statSync(p).isDirectory()) { if (depth < 5 && files.length < 400) walk(p, depth + 1); }
      else if (files.length < 400) files.push({ path: path.relative(ROOT, p), size: fs.statSync(p).size });
    }
  };
  if (fs.existsSync(base)) walk(base, 0);
  return files;
}

// ---------- report (what the Report view and a step's Result tab show) ----------

const stripAnsi = s => String(s).replace(/\u001b\[[0-9;]*m/g, '');
const tcId = title => (String(title).match(/\bTC-\d+\b/) || [])[0] || null;

function readRel(rel, limit = 300_000) {
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) return null;
  const t = fs.readFileSync(abs, 'utf8');
  return t.length > limit ? `${t.slice(0, limit)}\n\n… (cut: the file is longer)` : t;
}

function readJSONRel(rel) {
  const t = readRel(rel, Infinity);
  if (t == null) return null;
  try { return JSON.parse(t); } catch (e) { return { invalid: `${rel} is not valid JSON: ${e.message}` }; }
}

/** A Playwright JSON report as a flat list of tests. Screenshot and trace paths point at the copies in the run folder. */
function playwrightTests(report, evidenceDir) {
  if (!Array.isArray(report?.suites)) return [];
  const artifacts = path.join(ROOT, 'playbook', 'test-results', 'artifacts') + path.sep;
  const tests = [];
  const walk = (suite, titles) => {
    const here = suite.title && !/\.(ts|js)$/.test(suite.title) ? [...titles, suite.title] : titles;
    for (const spec of suite.specs || []) {
      for (const t of spec.tests || []) {
        const results = t.results || [];
        const last = results.at(-1) || {};
        const err = results.map(r => r.error?.message || r.errors?.[0]?.message).filter(Boolean).at(-1);
        const evidence = [];
        for (const a of last.attachments || []) {
          if (!a.path?.startsWith(artifacts) || !['screenshot', 'trace', 'video'].includes(a.name)) continue;
          const rel = `${evidenceDir}/${a.path.slice(artifacts.length).split(path.sep).join('/')}`;
          if (fs.existsSync(path.join(ROOT, rel))) evidence.push({ kind: a.name, path: rel });
        }
        tests.push({
          id: tcId(spec.title), title: spec.title, suite: here.join(' › '), file: spec.file, line: spec.line,
          status: t.status === 'expected' ? 'passed' : t.status === 'unexpected' ? 'failed' : t.status,
          duration: last.duration || 0,
          error: err ? stripAnsi(err).split('\n').filter(l => l.trim()).slice(0, 8).join('\n') : null,
          evidence,
        });
      }
    }
    for (const s of suite.suites || []) walk(s, here);
  };
  for (const s of report.suites) walk(s, []);
  return tests;
}

export function runReport(run) {
  const dir = runDir(run);
  const has = rel => fs.existsSync(path.join(ROOT, rel));
  const docs = {};
  if (has(dir)) for (const f of fs.readdirSync(path.join(ROOT, dir)).sort()) if (f.endsWith('.md')) docs[f] = readRel(`${dir}/${f}`);
  for (const f of ['results/summary.md', 'results/github/summary.md']) { const t = readRel(`${dir}/${f}`); if (t != null) docs[f] = t; }

  const local = readJSONRel(`${dir}/results/results.json`);
  const gh = readJSONRel(`${dir}/results/github/github.json`);
  const html = rel => (has(rel) ? rel : null);
  return {
    id: run.id, mode: run.mode, target: TARGETS[run.target]?.label || run.target,
    docs,
    cases: readJSONRel(`${dir}/test-cases.json`),
    local: !local ? null : local.invalid ? { invalid: local.invalid }
      : { tests: playwrightTests(local, `${dir}/results/evidence`), html: html(`${dir}/results/html/index.html`), at: local.stats?.startTime || null },
    github: !gh ? null : gh.invalid ? { invalid: gh.invalid } : {
      url: gh.url, conclusion: gh.conclusion, branch: gh.branch, commit: gh.commit, at: gh.finishedAt,
      tests: (gh.tests || []).map(t => ({ ...t, id: tcId(t.title) })), html: html(`${dir}/results/github/report/results/html/index.html`),
    },
    drafts: readJSONRel(`${dir}/defects-draft.json`),
    defects: listDefects().filter(d => d.run === run.id),
  };
}
