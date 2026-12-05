// QA Playbook Console, front end. Plain JavaScript, no build step.

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const main = $('#main');
const TABS = ['runs', 'workflow', 'agents', 'defects'];
const TOOLS = ['Read', 'Write', 'Edit', 'Glob', 'Grep', 'Bash', 'WebFetch', 'WebSearch'];
const DEFECT_STATUSES = ['Open', 'In progress', 'Fixed', 'Retest', 'Closed', 'Rejected'];

const STEP_STATUS = {
  pending: ['Waiting', ''], running: ['Working', 'blue'], awaiting_approval: ['Needs your approval', 'amber'],
  approved: ['Approved', 'green'], failed: ['Failed', 'red'], skipped: ['Skipped', ''],
};
const RUN_STATUS = {
  running: ['Running', 'blue'], waiting: ['Waiting for you', 'amber'], failed: ['Failed', 'red'], done: ['Done', 'green'],
  stopped: ['Stopped', 'red'], paused: ['Paused', ''], idle: ['Idle', ''],
};

const S = {
  tab: 'runs', meta: { targets: {}, appUrl: '' }, agents: [], workflows: [],
  wfId: 'default', wf: null, wfDirty: false, wfSel: null, wfErrors: [],
  runs: [], runId: null, run: null, newRun: false, stepSel: null, stepPinned: false, runTab: 'log', runTabPinned: false, logs: {}, reject: null, panelStale: false,
  runView: 'steps', report: null, reportLoading: null, open: new Set(),
  agentSel: null, agentDraft: null, agentNew: false, agentDirty: false,
  defects: [], defectFilter: 'all',
  app: null, claude: null, claudeChecking: false,
};

// ---------- small helpers ----------

async function api(url, { method = 'GET', body } = {}) {
  const res = await fetch(url, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `${res.status} ${res.statusText}`);
  return data;
}

function toast(msg, kind = '') {
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = msg;
  $('#toasts').append(el);
  setTimeout(() => el.remove(), kind === 'error' ? 8000 : 3500);
}

const guard = fn => async (...args) => { try { return await fn(...args); } catch (e) { toast(e.message, 'error'); } };
const chip = ([label, color]) => `<span class="chip ${color}">${esc(label)}</span>`;
const clock = iso => (iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '');
const dateTime = iso => (iso ? new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '');
const duration = (a, b) => {
  if (!a) return '';
  const s = Math.max(0, Math.round(((b ? new Date(b) : new Date()) - new Date(a)) / 1000));
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;
};
const size = n => (n == null ? '' : n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`);
const rawUrl = p => `/raw/${p.split('/').map(encodeURIComponent).join('/')}`;
const targetLabel = k => S.meta.targets[k] || k;
const clone = o => JSON.parse(JSON.stringify(o));

function ancestorsOf(steps, id) {
  const byId = Object.fromEntries(steps.map(s => [s.id, s]));
  const seen = new Set();
  const walk = x => { for (const d of byId[x]?.after || []) if (!seen.has(d)) { seen.add(d); walk(d); } };
  walk(id);
  return seen;
}
function descendantsOf(steps, id) {
  const seen = new Set();
  const walk = x => { for (const s of steps) if ((s.after || []).includes(x) && !seen.has(s.id)) { seen.add(s.id); walk(s.id); } };
  walk(id);
  return seen;
}
function levelsOf(steps) {
  const byId = Object.fromEntries(steps.map(s => [s.id, s]));
  const memo = {};
  const level = (id, stack = new Set()) => {
    if (memo[id] !== undefined) return memo[id];
    if (stack.has(id)) return 0;
    stack.add(id);
    const deps = (byId[id]?.after || []).filter(d => byId[d]);
    memo[id] = deps.length ? Math.max(...deps.map(d => level(d, stack))) + 1 : 0;
    return memo[id];
  };
  return Object.fromEntries(steps.map(s => [s.id, level(s.id)]));
}

// Small, safe Markdown renderer for plan.md, test-cases.md, review.md and friends.
function md(src) {
  const lines = String(src).replace(/\r/g, '').split('\n');
  const inline = s => esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  const cells = r => r.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
  let html = '';
  let i = 0;
  const isBlock = l => /^(```|#{1,4}\s|\s*\||\s*[-*]\s+|\s*\d+\.\s+|>)/.test(l);
  while (i < lines.length) {
    const l = lines[i];
    if (/^```/.test(l)) {
      const buf = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++;
      html += `<pre><code>${esc(buf.join('\n'))}</code></pre>`;
      continue;
    }
    const h = l.match(/^(#{1,4})\s+(.*)/);
    if (h) { const n = h[1].length + 1; html += `<h${n}>${inline(h[2])}</h${n}>`; i++; continue; }
    if (/^\s*\|/.test(l)) {
      const rows = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(lines[i++]);
      const body = rows.slice(1).filter(r => !/^\s*\|?\s*:?-{2,}/.test(r));
      html += `<table><thead><tr>${cells(rows[0]).map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${body.map(r => `<tr>${cells(r).map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
      continue;
    }
    if (/^\s*[-*]\s+/.test(l) || /^\s*\d+\.\s+/.test(l)) {
      const ordered = /^\s*\d+\.\s+/.test(l);
      const re = ordered ? /^\s*\d+\.\s+/ : /^\s*[-*]\s+/;
      const items = [];
      while (i < lines.length && re.test(lines[i])) items.push(lines[i++].replace(re, ''));
      html += `<${ordered ? 'ol' : 'ul'}>${items.map(x => `<li>${inline(x)}</li>`).join('')}</${ordered ? 'ol' : 'ul'}>`;
      continue;
    }
    if (/^>/.test(l)) {
      const buf = [];
      while (i < lines.length && /^>/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
      html += `<blockquote>${inline(buf.join(' '))}</blockquote>`;
      continue;
    }
    if (!l.trim()) { i++; continue; }
    const buf = [];
    while (i < lines.length && lines[i].trim() && !isBlock(lines[i])) buf.push(lines[i++]);
    html += `<p>${inline(buf.join(' '))}</p>`;
  }
  return html;
}

// ---------- modal and popovers ----------

function modal(title, body, { foot = '', narrow = false } = {}) {
  $('#modal-root').innerHTML = `<div class="modal-back" data-action="modal-back"><div class="modal ${narrow ? 'narrow' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="modal-head"><h3>${esc(title)}</h3><button class="btn ghost small" data-action="modal-close" aria-label="Close">✕</button></div>
    <div class="modal-body">${body}</div>${foot ? `<div class="modal-foot">${foot}</div>` : ''}</div></div>`;
  $('#modal-root input, #modal-root textarea')?.focus();
}
const closeModal = () => { $('#modal-root').innerHTML = ''; };

function renderPills() {
  const a = S.app;
  $('#app-pill').innerHTML = `<span class="dot ${a?.running ? 'on' : 'off'}"></span>${a?.running ? esc(a.label) : 'ShopLab stopped'}`;
  const c = S.claude;
  $('#claude-pill').innerHTML = `<span class="dot ${!c?.checked ? 'warn' : c.ok ? 'on' : 'off'}"></span>Claude: ${!c?.checked ? 'not checked' : c.ok ? 'signed in' : 'sign-in needed'}`;
  if (!$('#app-pop').hidden) $('#app-pop').innerHTML = appPop();
  if (!$('#claude-pop').hidden) $('#claude-pop').innerHTML = claudePop();
}

function appPop() {
  const current = S.app?.target || 'v1';
  return `<h4>App under test</h4>
    <p>ShopLab at <a href="${esc(S.meta.appUrl)}" target="_blank" rel="noopener">${esc(S.meta.appUrl)}</a>. Live runs start the version they need on their own; use this to look at a version yourself.</p>
    ${Object.entries(S.meta.targets).map(([k, v]) => `<label class="opt"><input type="radio" name="app-target" value="${esc(k)}" ${current === k ? 'checked' : ''}> <span>${esc(v)}</span></label>`).join('')}
    <div class="row wrap" style="margin-top:10px">
      <button class="btn small primary" data-action="app-start">${S.app?.running ? 'Restart with this version' : 'Start'}</button>
      ${S.app?.running ? '<button class="btn small" data-action="app-stop">Stop</button>' : ''}
      ${S.app?.running ? `<a class="btn small ghost" href="${esc(S.meta.appUrl)}" target="_blank" rel="noopener">Open ↗</a>` : ''}
    </div>`;
}

function claudePop() {
  const c = S.claude || {};
  return `<h4>Claude Code</h4>
    <p>Live runs start each agent with the <span class="mono">claude</span> command on this Mac, using your Claude sign-in.</p>
    <p><b>${esc(c.message || 'Not checked yet.')}</b></p>
    ${c.checked && !c.ok ? '<p>To sign in: open Terminal, run <span class="mono">claude</span>, type <span class="mono">/login</span> and follow the steps. Then check again.</p>' : ''}
    <button class="btn small primary" data-action="claude-check" ${S.claudeChecking ? 'disabled' : ''}>${S.claudeChecking ? '<span class="spin"></span> Checking…' : 'Check now'}</button>
    <p class="hint" style="margin-top:8px">Checking sends one tiny request to Claude.</p>`;
}

function updateBadges() {
  const waiting = S.runs.reduce((n, r) => n + (r.waiting || 0), 0);
  const w = $('#waiting-count');
  w.hidden = !waiting;
  w.textContent = waiting;
  const open = S.defects.filter(d => !['Closed', 'Rejected', 'Fixed'].includes(d.status)).length;
  const d = $('#defect-count');
  d.hidden = !open;
  d.textContent = open;
  document.title = waiting ? `(${waiting}) QA Playbook Console` : 'QA Playbook Console';
}

// ---------- flow diagram (shared by Workflow and Runs) ----------

const NODE_W = 236, NODE_H = 84, GAP_X = 26, GAP_Y = 46, PAD = 22, LOOP_SPACE = 130;

function flowHTML(steps, { state = null, selected = null } = {}) {
  if (!steps.length) return '<p class="empty">No steps yet. Click “Add step”.</p>';
  const levels = levelsOf(steps);
  const rows = [];
  steps.forEach(s => { (rows[levels[s.id]] ||= []).push(s); });
  const maxCols = Math.max(1, ...rows.map(r => (r ? r.length : 0)));
  const hasLoop = steps.some(s => s.loopBack?.to);
  const innerW = maxCols * NODE_W + (maxCols - 1) * GAP_X;
  const width = innerW + PAD * 2 + (hasLoop ? LOOP_SPACE : 0);
  const height = rows.length * NODE_H + (rows.length - 1) * GAP_Y + PAD * 2;
  const pos = {};
  rows.forEach((row, r) => {
    if (!row) return;
    const rowW = row.length * NODE_W + (row.length - 1) * GAP_X;
    const x0 = PAD + (innerW - rowW) / 2;
    row.forEach((s, c) => { pos[s.id] = { x: x0 + c * (NODE_W + GAP_X), y: PAD + r * (NODE_H + GAP_Y) }; });
  });

  let edges = '';
  for (const s of steps) {
    for (const d of s.after || []) {
      const a = pos[d], b = pos[s.id];
      if (!a || !b) continue;
      const x1 = a.x + NODE_W / 2, y1 = a.y + NODE_H, x2 = b.x + NODE_W / 2, y2 = b.y - 3;
      const my = (y1 + y2) / 2;
      const done = state && ['approved', 'skipped'].includes(state[d]?.status);
      edges += `<path class="edge ${done ? 'done' : ''}" d="M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}" marker-end="url(#ar-${done ? 'done' : 'n'})"/>`;
    }
  }
  for (const s of steps) {
    const lb = s.loopBack;
    if (!lb?.to || !pos[lb.to] || !pos[s.id]) continue;
    const a = pos[s.id], b = pos[lb.to];
    const label = `send back ≤${lb.max ?? 2}×`;
    if (lb.to === s.id) {
      const x = a.x + NODE_W, y = a.y + NODE_H / 2;
      edges += `<path class="edge loop" d="M${x},${y - 14} C${x + 55},${y - 40} ${x + 55},${y + 40} ${x + 4},${y + 14}" marker-end="url(#ar-loop)"/>
        <text class="edge-label" x="${x + 46}" y="${y + 4}">${esc(label)}</text>`;
    } else {
      const x1 = a.x + NODE_W, y1 = a.y + NODE_H / 2, x2 = b.x + NODE_W + 4, y2 = b.y + NODE_H / 2;
      const bulge = Math.max(x1, x2) + 80;
      edges += `<path class="edge loop" d="M${x1},${y1} C${bulge},${y1} ${bulge},${y2} ${x2},${y2}" marker-end="url(#ar-loop)"/>
        <text class="edge-label" x="${bulge - 52}" y="${(y1 + y2) / 2 + 4}">${esc(label)}</text>`;
    }
  }
  const marker = (id, color) => `<marker id="ar-${id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" style="fill:${color}"/></marker>`;
  const defs = `<defs>${marker('n', 'var(--line-strong)')}${marker('done', 'var(--green)')}${marker('loop', 'var(--amber)')}</defs>`;

  const nodes = steps.map((s, i) => {
    const p = pos[s.id];
    const st = state?.[s.id];
    const cls = st ? `s-${st.status}` : 'design';
    const foot = st
      ? chip(STEP_STATUS[st.status] || [st.status, '']) + (st.attempt > 1 ? `<span class="chip outline">try ${st.attempt}</span>` : '')
      : (s.approval ? '<span class="chip amber">Your approval</span>' : '<span class="chip">Auto-continue</span>')
        + (s.loopBack ? '<span class="chip outline">↩ send-back</span>' : '')
        + (s.onApprove === 'publish-defects' ? '<span class="chip outline">publishes bugs</span>' : '');
    return `<div class="node ${cls} ${selected === s.id ? 'selected' : ''}" data-action="select-node" data-step="${esc(s.id)}" role="button" tabindex="0"
      style="left:${p.x}px;top:${p.y}px;width:${NODE_W}px;height:${NODE_H}px" title="${esc(s.title)}">
      <div class="n-top"><span class="n-num">${i + 1}</span><span class="n-title">${esc(s.title || s.id)}</span>${st?.status === 'running' ? '<span class="spin"></span>' : ''}</div>
      <div class="n-agent">${esc(s.agent || 'no agent chosen')}</div>
      <div class="n-foot">${foot}</div></div>`;
  }).join('');
  return `<div class="flow" style="width:${width}px;height:${height}px"><svg width="${width}" height="${height}">${defs}${edges}</svg>${nodes}</div>`;
}

// ---------- Runs tab ----------

function summarize(run) {
  return { id: run.id, title: run.title, status: run.status, waiting: run.waiting, mode: run.mode, target: run.target, createdAt: run.createdAt, paused: run.paused };
}

function renderRuns() {
  main.innerHTML = `<div class="split">
    <aside class="sidebar">
      <div class="sidebar-head"><button class="btn primary block" data-action="new-run">+ New run</button></div>
      <div class="sidebar-list" id="run-list"></div>
    </aside>
    <section class="content flush" id="run-main"></section></div>`;
  renderRunList();
  renderRunMain();
}

function renderRunList() {
  const el = $('#run-list');
  if (!el) return;
  el.innerHTML = S.runs.length ? S.runs.map(r => `
    <button class="list-item ${r.id === S.runId && !S.newRun ? 'active' : ''}" data-action="open-run" data-id="${esc(r.id)}">
      <div class="li-top"><span class="li-id">${esc(r.id)}</span><span class="li-meta">${r.waiting ? `<span class="chip amber">${r.waiting} waiting</span>` : chip(RUN_STATUS[r.status] || [r.status, ''])}</span></div>
      <div class="li-title">${esc(r.title)}</div>
      <div class="li-title">${r.mode === 'live' ? 'Live' : 'Simulated'} · ${esc(targetLabel(r.target))}</div>
    </button>`).join('') : '<p class="empty">No runs yet.</p>';
}

function renderRunMain() {
  const el = $('#run-main');
  if (!el) return;
  if (S.newRun || !S.run) { el.innerHTML = newRunForm(); return; }
  if (S.runView === 'report') {
    el.innerHTML = `<div class="run-wrap">${runHead()}<div class="report" id="report">${reportHTML()}</div></div>`;
    ensureReport();
    return;
  }
  el.innerHTML = `<div class="run-wrap">${runHead()}<div class="run-body">
      <div class="run-flow" id="run-flow">${flowHTML(S.run.steps, { state: S.run.state, selected: S.stepSel })}</div>
      <div class="step-panel" id="step-panel">${stepPanel()}</div></div></div>`;
  afterPanelRender(true);
}

function newRunForm() {
  const c = S.claude;
  return `<div class="content"><form class="form-narrow" id="new-run-form">
    <h2>New run</h2>
    <p class="muted">Paste a user story. The agents work through the workflow in order, and every step with an approval gate waits for you before the next one starts.</p>
    <div class="grid2">
      <label class="field"><span>Story ID</span><input type="text" name="storyId" placeholder="Empty = next STORY-00N"></label>
      <label class="field"><span>Title</span><input type="text" name="title" placeholder="Short name for this run"></label>
    </div>
    <label class="field"><span>User story</span><textarea name="story" rows="10" required placeholder="As a shopper, I want … so that …&#10;&#10;Acceptance criteria:&#10;- …"></textarea></label>
    <div class="grid2">
      <label class="field"><span>Workflow</span><select name="workflow">${S.workflows.map(w => `<option value="${esc(w.id)}" ${w.id === S.wfId ? 'selected' : ''}>${esc(w.name)} (${w.steps} steps)</option>`).join('')}</select></label>
      <label class="field"><span>App under test</span><select name="target">${Object.entries(S.meta.targets).map(([k, v]) => `<option value="${esc(k)}" ${k === 'bugs' ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>
        <small>ShopLab on this Mac. Versions with bugs give the defect agent something to find.</small></label>
    </div>
    <div class="field"><span>How the agents run</span>
      <div class="mode-cards">
        <label class="mode-card"><input type="radio" name="mode" value="simulate" ${c?.ok ? '' : 'checked'}><div><b>Simulate</b><small>Fixed sample outputs, to try the flow and the buttons. They don't follow your story, and feedback changes nothing. Doesn't use Claude.</small></div></label>
        <label class="mode-card"><input type="radio" name="mode" value="live" ${c?.ok ? 'checked' : ''}><div><b>Live</b><small>Real agents run with Claude Code: they read your story, act on your feedback, write files and run Playwright. Uses your Claude plan.</small></div></label>
      </div>
    </div>
    ${c?.checked && !c.ok ? `<div class="notice">Claude isn't signed in, so live runs will fail. ${esc(c.message)}</div>` : ''}
    <label class="field"><span>Model for live runs</span><select name="model"><option value="">Each agent's own setting</option><option value="sonnet">Sonnet</option><option value="opus">Opus</option><option value="haiku">Haiku</option></select></label>
    <div class="row"><button class="btn primary" type="submit">Start run</button>${S.runs.length ? '<button class="btn ghost" type="button" data-action="cancel-new-run">Cancel</button>' : ''}</div>
  </form></div>`;
}

function runHead() {
  const r = S.run;
  const cost = Object.values(r.state).reduce((a, s) => a + (s.cost || 0), 0);
  const finished = r.status === 'done';
  return `<div class="run-head">
    <div class="grow">
      <div class="meta"><b>${esc(r.id)}</b>${r.mode === 'live' ? '<span class="chip blue">Live</span>' : '<span class="chip">Simulated</span>'}
        <span>${esc(targetLabel(r.target))}</span><span>·</span><span>workflow “${esc(r.workflowName)}”</span>${r.mode === 'live' && cost ? `<span>· $${cost.toFixed(2)}</span>` : ''}</div>
      <h2>${esc(r.title)}</h2>
    </div>
    <div class="row wrap">
      <div class="view-switch" role="tablist" aria-label="View">
        <button role="tab" aria-selected="${S.runView === 'steps'}" class="${S.runView === 'steps' ? 'active' : ''}" data-action="run-view" data-view="steps">Steps</button>
        <button role="tab" aria-selected="${S.runView === 'report'}" class="${S.runView === 'report' ? 'active' : ''}" data-action="run-view" data-view="report">Report</button>
      </div>
      ${chip(RUN_STATUS[r.status] || [r.status, ''])}${r.paused && r.status !== 'paused' ? '<span class="chip">Paused</span>' : ''}
      ${r.mode !== 'live' ? '<button class="btn small" data-action="run-live" title="Run every step again with Claude, from step 1. Feedback you gave is kept.">Redo in Live</button>' : ''}
      ${r.paused || r.stopped ? '<button class="btn small" data-action="run-resume">Resume</button>'
        : !finished ? '<button class="btn small" data-action="run-pause" title="Let running steps finish, but start no new ones">Pause</button>' : ''}
      ${!r.stopped && !finished ? '<button class="btn small danger" data-action="run-stop" title="Stop running agents now">Stop</button>' : ''}
    </div></div>`;
}

function rejectForm(def) {
  if (S.reject?.step !== def.id) return '';
  const anc = ancestorsOf(S.run.steps, def.id);
  const targets = [def, ...S.run.steps.filter(s => anc.has(s.id))];
  const sim = S.run.mode !== 'live';
  return `<div class="box" style="margin-top:12px">
    ${sim ? `<div class="notice">This is a <b>Simulate</b> run. No agent reads feedback here, so the step comes back with the same sample files.</div>` : ''}
    <label class="field"><span>What should change?</span><textarea id="reject-text" rows="4" placeholder="Be specific, for example: add negative cases for an empty cart and a wrong quantity.">${esc(S.reject.text)}</textarea></label>
    <label class="field"><span>Send to</span><select id="reject-target">${targets.map(s => `<option value="${esc(s.id)}" ${S.reject.target === s.id ? 'selected' : ''}>${s.id === def.id ? 'This step: redo it' : `${esc(s.title)} (${esc(s.agent)})`}</option>`).join('')}</select>
      <small>The step you pick runs again with your feedback, and every step after it runs again too. This step also sees your feedback when it runs again.</small></label>
    ${sim ? `<label class="check" style="margin-bottom:12px"><input type="checkbox" id="reject-live" ${S.reject.live ? 'checked' : ''}><span>Redo this run in <b>Live</b> mode, so Claude acts on my feedback. Every step runs again with Claude, from step 1.</span></label>` : ''}
    <div class="row"><button class="btn primary" data-action="send-back">Send back</button><button class="btn ghost" data-action="cancel-reject">Cancel</button></div></div>`;
}

function stepPanel() {
  const r = S.run;
  const def = r.steps.find(s => s.id === S.stepSel);
  if (!def) return '<p class="empty">Pick a step in the flow.</p>';
  const st = r.state[def.id];
  const head = `<div class="panel-head"><h3>${esc(def.title)}</h3>${chip(STEP_STATUS[st.status] || [st.status, ''])}<span class="chip outline mono">${esc(def.agent)}</span>
    ${st.attempt ? `<span class="muted">Attempt ${st.attempt}${st.startedAt ? ` · ${duration(st.startedAt, st.endedAt)}` : ''}${st.cost ? ` · $${st.cost.toFixed(3)}` : ''}</span>` : ''}</div>`;

  let decision = '';
  if (st.status === 'awaiting_approval') {
    decision = `<div class="decision"><p><b>Waiting for you.</b> Check the summary and outputs, then approve to start the next step, or send the work back with feedback.</p>
      ${st.note ? `<p>⚠ ${esc(st.note)}</p>` : ''}
      ${def.onApprove === 'publish-defects' ? '<p>Approving publishes the drafted defects to the Defects tab.</p>' : ''}
      <div class="row wrap"><button class="btn approve" data-action="approve">✓ Approve and continue</button><button class="btn" data-action="open-reject">↩ Send back…</button></div>${rejectForm(def)}</div>`;
  } else if (st.status === 'failed') {
    decision = `<div class="decision fail"><p><b>This step failed.</b></p><p class="mono" style="white-space:pre-wrap">${esc(st.error || '')}</p>
      <div class="row wrap"><button class="btn primary" data-action="retry">Retry</button><button class="btn" data-action="skip">Skip this step</button><button class="btn" data-action="open-reject">Send back…</button></div>${rejectForm(def)}</div>`;
  } else if (st.status === 'pending') {
    const waitsFor = def.after.filter(d => !['approved', 'skipped'].includes(r.state[d]?.status)).map(d => r.steps.find(s => s.id === d)?.title || d);
    const why = waitsFor.length ? `Starts after <b>${waitsFor.map(esc).join(', ')}</b> ${waitsFor.length > 1 ? 'are' : 'is'} approved.` : r.stopped ? 'The run is stopped.' : r.paused ? 'The run is paused.' : 'Starting…';
    decision = `<div class="decision info"><div class="row wrap"><span class="grow">${why}</span><button class="btn small" data-action="skip">Skip this step</button></div></div>`;
  } else if (st.status === 'running') {
    decision = `<div class="decision info"><p style="margin:0"><span class="spin"></span> <b class="mono">${esc(def.agent)}</b> is working on this step. Follow along in the log.</p></div>`;
  } else if (st.status === 'approved') {
    decision = `<div class="decision info"><div class="row wrap"><span class="grow">Approved. Want changes anyway?</span><button class="btn small" data-action="open-reject">↩ Send back…</button></div>${rejectForm(def)}</div>`;
  } else if (st.status === 'skipped') {
    decision = '<div class="decision info"><div class="row"><span class="grow">Skipped.</span><button class="btn small" data-action="retry">Run it</button></div></div>';
  }

  const summary = st.summary ? `<div class="section-title">Agent summary</div><div class="summary mdsum md">${md(st.summary)}</div>` : '';
  const found = (st.outputs || []).filter(o => o.exists).length;
  const tabs = [['result', 'Result'], ['log', 'Log'], ['outputs', `Files${found ? ` (${found})` : ''}`], ['task', `Task${st.feedback.length ? ` · ${st.feedback.length} feedback` : ''}`], ['history', 'History']];
  return head + decision + feedbackNote(def, st) + summary
    + `<div class="inner-tabs">${tabs.map(([k, l]) => `<button class="${S.runTab === k ? 'active' : ''}" data-action="run-tab" data-tab="${k}">${esc(l)}</button>`).join('')}</div>`
    + `<div id="tab-body">${tabBody(def, st)}</div>`;
}

function logLine(e) {
  const t = e.text;
  const cls = t.startsWith('──') ? 'head' : /^(→|\$)/.test(t) ? 'tool' : t.startsWith('←') ? 'res'
    : /^(✗|stderr)/.test(t) ? 'err' : t.startsWith('✓') ? 'ok' : /^(↩|⚠|■)/.test(t) ? 'loop' : '';
  return `<div class="l ${cls}"><time>${clock(e.t)}</time><span>${esc(t)}</span></div>`;
}

// Human feedback this step works on: sent to it, or written while looking at it and sent to an earlier step.
function feedbackFor(def) {
  const r = S.run;
  const own = r.state[def.id].feedback.filter(f => !f.auto);
  const raised = r.steps.filter(s => s.id !== def.id).flatMap(s => r.state[s.id].feedback.filter(f => f.from === def.id && !f.auto).map(f => ({ ...f, to: s.title })));
  return [...own, ...raised].sort((a, b) => a.at.localeCompare(b.at));
}

function feedbackNote(def, st) {
  const fb = feedbackFor(def);
  if (!fb.length || st.attempt < 2 || ['pending', 'skipped'].includes(st.status)) return '';
  const live = S.run.mode === 'live';
  return `<div class="fb-note"><div class="row wrap"><b class="grow">Your feedback for this step</b>${live ? '<span class="chip blue">The agent got this</span>' : '<span class="chip amber">Simulate: not acted on</span>'}</div>
    <ul>${fb.map(f => `<li>${esc(f.text)}${f.to ? ` <span class="muted">(sent to “${esc(f.to)}”)</span>` : ''}</li>`).join('')}</ul>
    ${live ? '<p class="hint">The agent summary below says how each item was handled.</p>' : '<p class="hint">Simulate always writes the same sample. Click <b>Redo in Live</b> at the top to have Claude do it.</p>'}</div>`;
}

function tabBody(def, st) {
  const r = S.run;
  if (S.runTab === 'result') {
    const rep = repData();
    ensureReport();
    if (!rep) return '<p class="muted">Loading…</p>';
    if (rep.error) return `<div class="errors">${esc(rep.error)}</div>`;
    return stepResultHTML(def, st, rep.data);
  }
  if (S.runTab === 'log') {
    const lines = S.logs[`${r.id}/${def.id}`];
    return `<div class="log" id="log">${!lines ? '<div class="l">Loading…</div>' : lines.length ? lines.map(logLine).join('') : '<div class="l res">No log yet.</div>'}</div>`;
  }
  if (S.runTab === 'outputs') {
    const outs = st.outputs || [];
    const expected = (def.outputs || []).length;
    return `<ul class="files">${outs.length ? outs.map(o => `<li>${o.exists
      ? `<a href="#" data-action="view-file" data-path="${esc(o.path)}">${esc(o.path)}</a><span class="muted">${size(o.size)}</span>${/\.html$/.test(o.path) ? `<a class="btn small" href="${rawUrl(o.path)}" target="_blank" rel="noopener">Open ↗</a>` : ''}`
      : `<span class="missing">${esc(o.path)}</span><span class="chip">not written</span>`}</li>`).join('')
      : `<li class="muted">${expected ? 'Outputs appear here when the step finishes.' : 'This step declares no outputs.'}</li>`}</ul>
      <div class="section-title">All files in this run</div><div id="run-files"><button class="btn small" data-action="load-run-files">Show files</button></div>`;
  }
  if (S.runTab === 'task') {
    return `<div class="section-title">Task given to the agent</div><div class="summary">${esc(def.task)}</div>
      <div class="section-title">Expected outputs</div><div class="summary mono">${esc((def.outputs || []).join('\n') || 'None')}</div>
      <div class="section-title">Feedback sent to this step</div>
      ${st.feedback.length ? st.feedback.map(f => `<div class="feedback"><b>${f.auto ? 'Automatic' : 'You'}</b> · ${esc(clock(f.at))} · from “${esc(r.steps.find(s => s.id === f.from)?.title || f.from)}”\n${esc(f.text)}</div>`).join('') : '<p class="muted">None yet.</p>'}
      <p class="hint">This run keeps the workflow it started with. Edit steps in the Workflow tab for new runs.</p>`;
  }
  const items = r.history.filter(h => h.step === def.id || h.step === null).slice().reverse();
  return `<ul class="history">${items.map(h => `<li><time>${esc(clock(h.at))}</time><span><b>${esc(h.event)}</b>${h.note ? ` · ${esc(h.note)}` : ''}</span></li>`).join('')}</ul>`;
}

function afterPanelRender(scrollLogToEnd) {
  const log = $('#log');
  if (log && scrollLogToEnd) log.scrollTop = log.scrollHeight;
  if (S.runTab === 'log' && S.run && S.stepSel && !S.logs[`${S.run.id}/${S.stepSel}`]) loadLog();
}

function renderPanel() {
  const panel = $('#step-panel');
  if (!panel) return;
  const log = $('#log');
  const atBottom = !log || log.scrollTop + log.clientHeight >= log.scrollHeight - 40;
  const top = panel.scrollTop;
  panel.innerHTML = stepPanel();
  panel.scrollTop = top;
  S.panelStale = false;
  afterPanelRender(atBottom);
}

function updateRunView() {
  const wrap = $('.run-wrap');
  if (!wrap) return renderRunMain();
  const head = document.createElement('div');
  head.innerHTML = runHead();
  wrap.querySelector('.run-head').replaceWith(head.firstElementChild);
  if (S.runView === 'report' || !$('#run-flow')) {
    if (S.runView === 'report' && $('#report')) return ensureReport();
    return renderRunMain();
  }
  $('#run-flow').innerHTML = flowHTML(S.run.steps, { state: S.run.state, selected: S.stepSel });
  const panel = $('#step-panel');
  const a = document.activeElement;
  if (panel.contains(a) && /^(TEXTAREA|INPUT|SELECT)$/.test(a.tagName)) { S.panelStale = true; return; }
  renderPanel();
}

async function loadLog() {
  const k = `${S.run.id}/${S.stepSel}`;
  const stepId = S.stepSel;
  const lines = await api(`/api/runs/${encodeURIComponent(S.run.id)}/log/${encodeURIComponent(stepId)}`);
  S.logs[k] = lines;
  if (S.tab === 'runs' && S.runTab === 'log' && S.stepSel === stepId && $('#log')) {
    $('#log').innerHTML = lines.length ? lines.map(logLine).join('') : '<div class="l res">No log yet.</div>';
    $('#log').scrollTop = $('#log').scrollHeight;
  }
}

function defaultTab() {
  const st = S.run?.state[S.stepSel];
  return st && ['awaiting_approval', 'approved'].includes(st.status) && (st.outputs || []).some(o => o.exists) ? 'result' : 'log';
}

function autoSelectStep() {
  const r = S.run;
  if (!r) return;
  if (S.stepPinned && r.state[S.stepSel]) return;
  for (const status of ['awaiting_approval', 'running', 'failed']) {
    const s = r.steps.find(x => r.state[x.id].status === status);
    if (s) { S.stepSel = s.id; return; }
  }
  const last = [...r.steps].reverse().find(x => r.state[x.id].status === 'approved');
  S.stepSel = last?.id || r.steps[0]?.id;
}

async function selectRun(id) {
  const run = await api(`/api/runs/${encodeURIComponent(id)}`);
  Object.assign(S, { run, runId: id, newRun: false, stepPinned: false, reject: null, runTabPinned: false });
  autoSelectStep();
  S.runTab = defaultTab();
}

// ---------- report: story, test cases, results and defects on screen ----------

const reportSig = r => r.mode + JSON.stringify(r.steps.map(s => [r.state[s.id].status, r.state[s.id].attempt, r.state[s.id].endedAt]));
const repData = () => (S.report && S.report.runId === S.run?.id ? S.report : null);
const runPath = name => `playbook/runs/${S.run.id}/${name}`;
const secs = ms => `${(ms / 1000).toFixed(1)} s`;

async function ensureReport(force = false) {
  const r = S.run;
  if (!r) return;
  const sig = reportSig(r);
  if (!force && S.report?.runId === r.id && S.report.sig === sig) return;
  const k = `${r.id}|${sig}`;
  if (S.reportLoading === k) return;
  S.reportLoading = k;
  let next;
  try { next = { runId: r.id, sig, data: await api(`/api/runs/${encodeURIComponent(r.id)}/report`) }; }
  catch (e) { next = { runId: r.id, sig, error: `The report couldn't load: ${e.message}` }; }
  finally { if (S.reportLoading === k) S.reportLoading = null; }
  if (S.run?.id !== r.id) return;
  S.report = next;
  paintReport();
}

function paintReport() {
  if (S.tab !== 'runs' || !S.run) return;
  const rep = $('#report');
  if (rep) { const top = rep.scrollTop; rep.innerHTML = reportHTML(); rep.scrollTop = top; return; }
  if (S.runTab !== 'result' || !$('#tab-body')) return;
  const a = document.activeElement;
  if ($('#step-panel')?.contains(a) && /^(TEXTAREA|INPUT|SELECT)$/.test(a.tagName)) { S.panelStale = true; return; }
  renderPanel();
}

const RESULT = {
  passed: ['Passed', 'green'], failed: ['Failed', 'red'], timedOut: ['Timed out', 'red'], interrupted: ['Stopped', 'red'],
  flaky: ['Flaky', 'amber'], skipped: ['Skipped', ''],
};
const resultChip = t => (t ? chip(RESULT[t.status] || [t.status, '']) : '<span class="muted">not run</span>');
const TYPE_COLOR = { positive: 'green', negative: 'amber', edge: 'blue' };
const DOC_TITLES = {
  'story.md': 'User story', 'plan.md': 'Test plan', 'test-cases.md': 'Test cases', 'locator-report.md': 'Locator report',
  'scripts-report.md': 'Scripts report', 'review.md': 'Code review', 'triage.md': 'Triage',
  'results/summary.md': 'Pipeline summary', 'results/github/summary.md': 'GitHub Actions summary',
};
const list = (items, tag = 'ul') => (items?.length ? `<${tag}>${items.map(x => `<li>${esc(x)}</li>`).join('')}</${tag}>` : '<p class="muted">—</p>');
const testsById = tests => {
  const m = {};
  for (const t of tests || []) {
    const k = t.id || t.title;
    if (!m[k] || t.status !== 'passed') m[k] = t; // keep the worst result when two tests share an ID
  }
  return m;
};

function docHTML(name, text, { fold = false } = {}) {
  if (text == null) return '';
  const verdict = (text.match(/VERDICT:\s*(PASS|CHANGES_NEEDED)/) || [])[1];
  const title = `${esc(DOC_TITLES[name] || name)}${verdict ? ` ${chip(verdict === 'PASS' ? ['Verdict: pass', 'green'] : ['Verdict: changes needed', 'amber'])}` : ''}`;
  const link = `<a href="#" class="file-link" data-action="view-file" data-path="${esc(runPath(name))}">${esc(name)}</a>`;
  if (!fold) return `<div class="doc"><div class="doc-head"><span class="grow">${title}</span>${link}</div><div class="md">${md(text)}</div></div>`;
  const key = `doc:${name}`;
  const open = S.open.has(key);
  return `<div class="doc fold"><div class="doc-head clickable" data-action="toggle" data-key="${esc(key)}" role="button" aria-expanded="${open}"><span class="caret">${open ? '▾' : '▸'}</span><span class="grow">${title}</span>${link}</div>${open ? `<div class="md">${md(text)}</div>` : ''}</div>`;
}

function casesHTML(d) {
  const cases = d.cases;
  if (!cases) return docHTML('test-cases.md', d.docs['test-cases.md']) || '<p class="muted">No test cases yet.</p>';
  if (!Array.isArray(cases)) return `<div class="errors">${esc(cases.invalid || 'test-cases.json is not a list.')}</div>${docHTML('test-cases.md', d.docs['test-cases.md'])}`;
  const local = testsById(d.local?.tests), gh = testsById(d.github?.tests);
  const showMac = !!d.local?.tests?.length, showGh = !!d.github?.tests?.length;
  const by = k => cases.reduce((m, c) => { const v = c[k] || '—'; m[v] = (m[v] || 0) + 1; return m; }, {});
  const types = by('type'), acs = by('criterion');
  const cov = `<div class="cov"><span class="muted">${cases.length} case${cases.length === 1 ? '' : 's'}:</span>
    ${Object.entries(types).map(([t, n]) => chip([`${n} ${t}`, TYPE_COLOR[t] || ''])).join('')}
    <span class="muted">·</span>${Object.entries(acs).sort().map(([a, n]) => `<span class="chip outline">${esc(a)} × ${n}</span>`).join('')}</div>`;
  const cols = 5 + showMac + showGh;
  const rows = cases.map(c => {
    const key = `case:${c.id}`;
    const open = S.open.has(key);
    const lt = local[c.id], gt = gh[c.id];
    const err = [lt, gt].find(t => t?.error)?.error;
    const shot = lt?.evidence?.find(e => e.kind === 'screenshot');
    const data = c.data && typeof c.data === 'object' ? Object.entries(c.data).map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`) : [];
    return `<tr class="clickable" data-action="toggle" data-key="${esc(key)}" aria-expanded="${open}">
        <td class="mono"><span class="caret">${open ? '▾' : '▸'}</span> ${esc(c.id)}</td><td>${esc(c.title)}</td><td class="mono">${esc(c.criterion || '')}</td>
        <td>${chip([c.type || '—', TYPE_COLOR[c.type] || ''])}</td><td>${esc(c.priority || '')}</td>
        ${showMac ? `<td>${resultChip(lt)}</td>` : ''}${showGh ? `<td>${resultChip(gt)}</td>` : ''}</tr>
      <tr class="detail" ${open ? '' : 'hidden'}><td colspan="${cols}"><div class="tc-detail">
        <div><div class="label">Before you start</div>${list(c.preconditions)}${data.length ? `<div class="label">Test data</div>${list(data)}` : ''}</div>
        <div><div class="label">Steps</div>${list(c.steps, 'ol')}</div>
        <div><div class="label">Expected result</div>${list(c.expected)}</div></div>
        ${err ? `<div class="label">Why it failed</div><pre class="err">${esc(err)}</pre>` : ''}
        ${shot ? `<a href="${rawUrl(shot.path)}" target="_blank" rel="noopener"><img class="thumb" src="${rawUrl(shot.path)}" alt="Screenshot when ${esc(c.id)} failed"></a>` : ''}
      </td></tr>`;
  }).join('');
  return `${cov}<table class="grid cases"><thead><tr><th>ID</th><th>Test case</th><th>AC</th><th>Type</th><th>Priority</th>${showMac ? '<th>This Mac</th>' : ''}${showGh ? '<th>GitHub</th>' : ''}</tr></thead><tbody>${rows}</tbody></table>
    <p class="hint">Click a row to see its steps and expected result.</p>`;
}

function countLine(tests) {
  const n = s => tests.filter(t => t.status === s).length;
  const parts = [['passed', 'green'], ['failed', 'red'], ['flaky', 'amber'], ['skipped', '']]
    .filter(([s]) => n(s) || s === 'passed' || s === 'failed').map(([s, c]) => chip([`${n(s)} ${s}`, n(s) ? c : '']));
  const other = tests.length - ['passed', 'failed', 'flaky', 'skipped'].reduce((a, s) => a + n(s), 0);
  return parts.join('') + (other ? chip([`${other} other`, 'red']) : '');
}

function resultsHTML(d) {
  const local = d.local?.tests || [], gh = d.github?.tests || [];
  const out = [];
  if (d.local?.invalid) out.push(`<div class="errors">${esc(d.local.invalid)}</div>`);
  if (d.github?.invalid) out.push(`<div class="errors">${esc(d.github.invalid)}</div>`);
  if (!local.length && !gh.length) {
    const docs = ['results/summary.md', 'results/github/summary.md'].map(n => docHTML(n, d.docs[n])).join('');
    return out.join('') + (docs || '<p class="muted">No test results yet. They appear after the pipeline step runs.</p>');
  }
  const cards = [];
  if (local.length) cards.push(`<div class="res-card"><div class="label">On this Mac</div><div class="row wrap">${countLine(local)}</div>
    <div class="row wrap links">${d.local.html ? `<a href="${rawUrl(d.local.html)}" target="_blank" rel="noopener">Playwright report ↗</a>` : ''}${d.local.at ? `<span class="muted">${esc(dateTime(d.local.at))}</span>` : ''}</div></div>`);
  if (d.github) cards.push(`<div class="res-card"><div class="label">On GitHub Actions</div><div class="row wrap">${gh.length ? countLine(gh) : chip([d.github.conclusion || 'no results', 'red'])}</div>
    <div class="row wrap links">${d.github.url ? `<a href="${esc(d.github.url)}" target="_blank" rel="noopener">GitHub run ↗</a>` : ''}${d.github.html ? `<a href="${rawUrl(d.github.html)}" target="_blank" rel="noopener">Playwright report ↗</a>` : ''}${d.github.branch ? `<span class="muted mono">${esc(d.github.branch)}</span>` : ''}</div></div>`);
  else cards.push('<div class="res-card"><div class="label">On GitHub Actions</div><p class="muted">Not run on GitHub.</p></div>');

  const lm = testsById(local), gm = testsById(gh);
  const keys = [...new Set([...local, ...gh].map(t => t.id || t.title))]
    .sort((a, b) => (/^TC-/.test(b) - /^TC-/.test(a)) || a.localeCompare(b, undefined, { numeric: true }));
  const rows = keys.map(k => {
    const lt = lm[k], gt = gm[k], t = lt || gt;
    const name = t.id ? t.title.replace(t.id, '').trim() : t.title.split(' › ').pop();
    const err = (lt?.status !== 'passed' && lt?.error) || (gt?.status !== 'passed' && gt?.error);
    const shot = lt?.evidence?.find(e => e.kind === 'screenshot'), trace = lt?.evidence?.find(e => e.kind === 'trace');
    const differs = lt && gt && lt.status !== gt.status;
    return `<tr><td>${t.id ? `<b class="mono">${esc(t.id)}</b> ` : ''}${esc(name)}${differs ? ' <span class="chip amber">differs</span>' : ''}
        ${t.file ? `<div class="muted small">${esc(t.file)}${t.line ? `:${t.line}` : ''}</div>` : ''}
        ${err ? `<pre class="err">${esc(err)}</pre>` : ''}
        ${shot || trace ? `<div class="row wrap evidence">${shot ? `<a href="${rawUrl(shot.path)}" target="_blank" rel="noopener"><img class="thumb" src="${rawUrl(shot.path)}" alt="Screenshot of the failure"></a>` : ''}${trace ? `<a class="btn small" href="${rawUrl(trace.path)}?download">Trace ↓</a><span class="hint">Open it at trace.playwright.dev</span>` : ''}</div>` : ''}</td>
      ${local.length ? `<td>${resultChip(lt)}${lt ? `<div class="muted small">${secs(lt.duration)}</div>` : ''}</td>` : ''}
      ${gh.length ? `<td>${resultChip(gt)}${gt ? `<div class="muted small">${secs(gt.duration)}</div>` : ''}</td>` : ''}</tr>`;
  }).join('');
  const agentSummary = d.docs['results/summary.md'] ? docHTML('results/summary.md', d.docs['results/summary.md'], { fold: true }) : '';
  return `${out.join('')}<div class="res-cards">${cards.join('')}</div>
    <table class="grid tests"><thead><tr><th>Test</th>${local.length ? '<th>This Mac</th>' : ''}${gh.length ? '<th>GitHub</th>' : ''}</tr></thead><tbody>${rows}</tbody></table>
    ${agentSummary}`;
}

function draftsHTML(d) {
  if (d.drafts?.invalid) return `<div class="errors">${esc(d.drafts.invalid)}</div>`;
  const drafts = Array.isArray(d.drafts) ? d.drafts : [];
  const published = d.defects || [];
  const seen = new Set();
  const cards = drafts.map(x => {
    const bug = published.find(b => b.title.toLowerCase() === String(x.title || '').toLowerCase());
    if (bug) seen.add(bug.id);
    return defectCard(x, bug);
  });
  for (const b of published) if (!seen.has(b.id)) cards.push(defectCard(b, b));
  if (!cards.length) return `<p class="muted">${d.drafts ? 'No product bugs: the triage agent drafted no defects.' : 'No defects yet. The triage step drafts them after the tests run.'}</p>`;
  return `<div class="bugs">${cards.join('')}</div>`;
}

function defectCard(x, bug) {
  const sev = x.severity === 'Critical' ? 'red' : x.severity === 'Major' ? 'amber' : '';
  const state = bug ? `<a href="#defects" class="chip ${bug.status === 'Open' ? 'amber' : bug.status === 'Closed' ? 'green' : ''}">${esc(bug.id)} · ${esc(bug.status)}</a>`
    : '<span class="chip outline" title="Approving the triage step publishes it. A bug that is already open is not added twice.">Draft</span>';
  return `<div class="bug"><div class="row wrap"><b class="grow">${esc(x.title)}</b>${state}</div>
    <div class="row wrap chips">${chip([x.severity || '—', sev])}${x.priority ? chip([`Priority ${x.priority}`, '']) : ''}${x.component ? chip([x.component, '']) : ''}${x.testCase ? `<span class="chip outline mono">${esc(x.testCase)}</span>` : ''}${x.simulated ? chip(['sample', '']) : ''}</div>
    <div class="grid2"><div><div class="label">Steps</div>${list(x.steps, 'ol')}</div>
    <div><div class="label">Expected</div><p>${esc(x.expected || '—')}</p><div class="label">Actual</div><p>${esc(x.actual || '—')}</p></div></div></div>`;
}

function stepResultHTML(def, st, d) {
  const dir = `playbook/runs/${S.run.id}/`;
  const outs = (st.outputs || []).filter(o => o.exists).map(o => o.path);
  if (!outs.length) {
    return `<p class="muted">${st.status === 'running' ? 'The agent is still working. What it writes shows here when it finishes.'
      : st.status === 'pending' ? "This step hasn't run yet." : 'This step wrote no files.'}</p>`;
  }
  const names = outs.filter(p => p.startsWith(dir)).map(p => p.slice(dir.length));
  const shared = outs.filter(p => !p.startsWith(dir));
  const parts = [];
  if (S.run.mode !== 'live') parts.push('<div class="notice">Simulated run: this is fixed sample content. It doesn\'t follow your story or your feedback.</div>');
  const hasCases = names.includes('test-cases.json') && Array.isArray(d.cases);
  for (const n of names) {
    if (!n.endsWith('.md') || n.startsWith('results/') || (n === 'test-cases.md' && hasCases)) continue;
    parts.push(docHTML(n, d.docs[n]));
  }
  if (names.includes('test-cases.json')) parts.push(casesHTML(d));
  if (names.some(n => n.startsWith('results/'))) parts.push(resultsHTML(d));
  if (names.includes('defects-draft.json')) parts.push(`<div class="section-title">Drafted defects</div>${draftsHTML(d)}`);
  if (shared.length) {
    parts.push(`<div class="section-title">Shared files written (${shared.length})</div><ul class="files">${shared.slice(0, 40).map(p => `<li><a href="#" data-action="view-file" data-path="${esc(p)}">${esc(p)}</a></li>`).join('')}</ul>`);
  }
  return parts.join('') || '<p class="muted">Nothing to show here. See the Files tab.</p>';
}

function reportHTML() {
  const rep = repData();
  if (!rep) return '<p class="empty">Loading the report…</p>';
  if (rep.error) return `<div class="errors">${esc(rep.error)}</div>`;
  const d = rep.data;
  const cases = Array.isArray(d.cases) ? d.cases : [];
  const local = d.local?.tests || [], gh = d.github?.tests || [];
  const n = (arr, s) => arr.filter(t => t.status === s).length;
  const bugs = (Array.isArray(d.drafts) ? d.drafts.length : 0) || d.defects.length;
  const stat = (v, label, cls = '') => `<div class="stat ${cls}"><b>${v}</b><span>${esc(label)}</span></div>`;
  const story = (d.docs['story.md'] || '').replace(/^# .*\n+/, '');
  return `<div class="report-inner">
    ${d.mode !== 'live' ? `<div class="notice row wrap"><span class="grow"><b>Simulated run.</b> Everything below is fixed sample content. It doesn't follow your story or your feedback.</span><button class="btn small" data-action="run-live">Redo in Live</button></div>` : ''}
    <div class="stat-row">
      ${stat(cases.length || '—', 'Test cases')}
      ${local.length ? stat(`${n(local, 'passed')} / ${local.length}`, 'Passed on this Mac', n(local, 'failed') ? 'bad' : 'good') : ''}
      ${gh.length ? stat(`${n(gh, 'passed')} / ${gh.length}`, 'Passed on GitHub', n(gh, 'failed') ? 'bad' : 'good') : ''}
      ${stat(bugs, 'Product bugs', bugs ? 'bad' : '')}
      ${stat(esc(d.target), 'App under test', 'wide')}
    </div>
    <h3 class="sec">User story</h3>
    <div class="doc"><div class="md">${story.trim() ? md(story) : '<p class="muted">No story.</p>'}</div></div>
    <h3 class="sec">Test cases</h3>${casesHTML(d)}
    <h3 class="sec">Test results</h3>${resultsHTML(d)}
    <h3 class="sec">Defects</h3>${draftsHTML(d)}
    <h3 class="sec">Reports from the agents</h3>
    ${['plan.md', 'locator-report.md', 'scripts-report.md', 'review.md', 'triage.md'].filter(x => d.docs[x] != null).map(x => docHTML(x, d.docs[x], { fold: true })).join('') || '<p class="muted">None yet.</p>'}
  </div>`;
}

// ---------- Workflow tab ----------

async function loadWorkflow(id) {
  const wf = await api(`/api/workflows/${encodeURIComponent(id)}`);
  S.wfId = id;
  S.wf = { name: wf.name, description: wf.description || '', steps: wf.steps };
  S.wfErrors = wf.errors || [];
  S.wfDirty = false;
  S.wfSel = null;
}

const curStep = () => S.wf?.steps.find(s => s.id === S.wfSel);

function errorsHTML() {
  return S.wfErrors.length ? `<div class="errors"><b>Fix before saving:</b><ul>${S.wfErrors.map(e => `<li>${esc(e)}</li>`).join('')}</ul></div>` : '';
}

function renderWorkflow() {
  if (!S.wf) {
    main.innerHTML = '<div class="content"><p class="empty">Loading…</p></div>';
    loadWorkflow(S.wfId).then(renderWorkflow).catch(e => toast(e.message, 'error'));
    return;
  }
  main.innerHTML = `<div class="split">
    <section class="wf-main">
      <div class="toolbar">
        <select id="wf-select" style="width:auto">${S.workflows.map(w => `<option value="${esc(w.id)}" ${w.id === S.wfId ? 'selected' : ''}>${esc(w.name)}</option>`).join('')}</select>
        <button class="btn small" data-action="wf-new">New workflow</button>
        <span class="spacer"></span>
        <span class="dirty" id="wf-dirty" ${S.wfDirty ? '' : 'hidden'}>Unsaved changes</span>
        <button class="btn" data-action="wf-revert" id="wf-revert" ${S.wfDirty ? '' : 'hidden'}>Discard</button>
        <button class="btn" data-action="wf-add">+ Add step</button>
        <button class="btn primary" data-action="wf-save">Save workflow</button>
      </div>
      <div id="wf-errors">${errorsHTML()}</div>
      <div class="flow-scroll" id="wf-flow">${flowHTML(S.wf.steps, { selected: S.wfSel })}</div>
      <div class="legend"><span><i></i>runs after</span><span><i class="loop"></i>automatic send-back</span><span><span class="chip amber">Your approval</span> waits for you before the next step starts</span></div>
      <p class="hint">Click a step to choose its agent, task, order and approval gate. Changes apply to new runs; runs already started keep the workflow they started with.</p>
    </section>
    <aside class="wf-editor" id="wf-editor">${wfEditor()}</aside></div>`;
}

function wfEditor() {
  const wf = S.wf;
  const s = curStep();
  if (!s) {
    return `<h3>Workflow settings</h3>
      <label class="field"><span>Name</span><input type="text" data-wf="name" value="${esc(wf.name)}"></label>
      <label class="field"><span>Description</span><textarea data-wf="description" rows="3">${esc(wf.description)}</textarea></label>
      <div class="section-title">Steps in order</div>
      <ol class="step-order">${wf.steps.map((x, i) => `<li data-action="wf-pick" data-step="${esc(x.id)}"><span class="n-num">${i + 1}</span><span class="grow">${esc(x.title)}</span><span class="muted mono">${esc(x.agent)}</span>${x.approval ? '<span class="chip amber">approval</span>' : ''}</li>`).join('')}</ol>
      <p class="hint">Pick a step to edit it, or add one with “+ Add step”.</p>`;
  }
  const idx = wf.steps.indexOf(s);
  const desc = descendantsOf(wf.steps, s.id);
  const anc = ancestorsOf(wf.steps, s.id);
  const agent = S.agents.find(a => a.name === s.agent);
  const others = wf.steps.filter(x => x.id !== s.id);
  const lb = s.loopBack;
  return `<div class="row" style="margin-bottom:14px"><button class="btn ghost small" data-action="wf-unpick">← All steps</button><span class="spacer"></span><span class="muted">Step ${idx + 1} of ${wf.steps.length}</span></div>
    <label class="field"><span>Title</span><input type="text" data-step-field="title" value="${esc(s.title)}"></label>
    <label class="field"><span>Step ID</span><input type="text" data-step-field="id" value="${esc(s.id)}"><small>Lowercase letters, numbers and dashes. Used to link steps.</small></label>
    <label class="field"><span>Agent</span><select data-step-field="agent"><option value="">Choose an agent…</option>${S.agents.map(a => `<option value="${esc(a.name)}" ${a.name === s.agent ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select>
      <small>${agent ? `${esc(agent.description)} <a href="#agents" data-action="edit-agent" data-name="${esc(agent.name)}">Edit this agent</a>` : 'The agent decides the role, tools and rules. Make new ones in the Agents tab.'}</small></label>
    <label class="field"><span>Task</span><textarea data-step-field="task" rows="5">${esc(s.task)}</textarea><small>What the agent should do in this step. You can use {{storyId}}, {{runDir}}, {{appUrl}} and {{release}}.</small></label>
    <div class="field"><span>Runs after</span>
      ${others.length ? `<div class="subbox">${others.map(o => `<label class="check"><input type="checkbox" data-after="${esc(o.id)}" ${s.after.includes(o.id) ? 'checked' : ''} ${desc.has(o.id) ? 'disabled' : ''}><span>${esc(o.title)}${desc.has(o.id) ? ' <small class="muted">(runs later)</small>' : ''}</span></label>`).join('')}</div>` : ''}
      <small>Nothing ticked: this step starts first. Steps that run after the same step work side by side.</small></div>
    <label class="check" style="margin-bottom:14px"><input type="checkbox" data-step-field="approval" ${s.approval ? 'checked' : ''}><span><b>Wait for my approval</b><br><small class="muted">The steps after this one start only when you approve it.</small></span></label>
    <label class="field"><span>Expected outputs</span><textarea data-step-field="outputs" rows="3" class="code">${esc(s.outputs.join('\n'))}</textarea><small>One per line, relative to the run folder, or starting with playbook/ or .github/. End folders with /.</small></label>
    <div class="field"><label class="check"><input type="checkbox" data-toggle="loop" ${lb ? 'checked' : ''}><span><b>Automatic send-back</b><br><small class="muted">If this step's output contains a phrase, send the work back without asking you.</small></span></label>
      ${lb ? `<div class="subbox">
        <label class="field"><span>Send back to</span><select data-loop="to">${[s, ...wf.steps.filter(x => anc.has(x.id))].map(x => `<option value="${esc(x.id)}" ${x.id === lb.to ? 'selected' : ''}>${x.id === s.id ? 'This step' : esc(x.title)}</option>`).join('')}</select></label>
        <label class="field"><span>When this text appears</span><input type="text" data-loop="when" value="${esc(lb.when)}" placeholder="VERDICT: CHANGES_NEEDED"></label>
        <div class="grid2"><label class="field"><span>In file</span><input type="text" data-loop="file" value="${esc(lb.file || '')}" placeholder="review.md (empty = summary)"></label>
        <label class="field"><span>At most</span><input type="number" min="1" max="10" data-loop="max" value="${lb.max ?? 2}"></label></div></div>` : ''}</div>
    <label class="field"><span>When approved</span><select data-step-field="onApprove"><option value="">Nothing else</option><option value="publish-defects" ${s.onApprove === 'publish-defects' ? 'selected' : ''}>Publish drafted defects to the tracker</option></select></label>
    <div class="row wrap"><button class="btn small" data-action="wf-move" data-dir="-1" ${idx === 0 ? 'disabled' : ''}>↑ Move up</button><button class="btn small" data-action="wf-move" data-dir="1" ${idx === wf.steps.length - 1 ? 'disabled' : ''}>↓ Move down</button><span class="spacer"></span><button class="btn small danger" data-action="wf-delete-step">Delete step</button></div>`;
}

let validateTimer = null;
function wfChanged({ editor = false } = {}) {
  S.wfDirty = true;
  $('#wf-dirty')?.removeAttribute('hidden');
  $('#wf-revert')?.removeAttribute('hidden');
  const flow = $('#wf-flow');
  if (flow) flow.innerHTML = flowHTML(S.wf.steps, { selected: S.wfSel });
  if (editor) $('#wf-editor').innerHTML = wfEditor();
  clearTimeout(validateTimer);
  validateTimer = setTimeout(guard(async () => {
    const r = await api('/api/workflows/validate', { method: 'POST', body: S.wf });
    S.wfErrors = r.errors;
    const el = $('#wf-errors');
    if (el) el.innerHTML = errorsHTML();
  }), 350);
}

function onStepField(t) {
  const s = curStep();
  if (!s) return;
  const f = t.dataset.stepField;
  if (f === 'id') {
    const id = t.value.trim();
    const ok = /^[a-z0-9][a-z0-9-]{0,30}$/.test(id) && !S.wf.steps.some(x => x !== s && x.id === id);
    t.style.borderColor = ok ? '' : 'var(--red)';
    if (!ok || id === s.id) return;
    for (const x of S.wf.steps) {
      x.after = x.after.map(a => (a === s.id ? id : a));
      if (x.loopBack?.to === s.id) x.loopBack.to = id;
    }
    s.id = id;
    S.wfSel = id;
    return wfChanged();
  }
  if (f === 'outputs') s.outputs = t.value.split('\n').map(x => x.trim()).filter(Boolean);
  else if (f === 'approval') s.approval = t.checked;
  else if (f === 'onApprove') { if (t.value) s.onApprove = t.value; else delete s.onApprove; }
  else s[f] = t.value;
  wfChanged({ editor: f === 'agent' || f === 'approval' });
}

// ---------- Agents tab ----------

function pickAgent(name) {
  const a = S.agents.find(x => x.name === name);
  if (!a) return;
  S.agentSel = name;
  S.agentNew = false;
  S.agentDraft = clone(a);
  S.agentDirty = false;
}

function renderAgents() {
  const a = S.agentDraft;
  main.innerHTML = `<div class="split">
    <aside class="sidebar">
      <div class="sidebar-head"><button class="btn primary block" data-action="agent-new">+ New agent</button></div>
      <div class="sidebar-list">${S.agents.map(x => `<button class="list-item ${!S.agentNew && S.agentSel === x.name ? 'active' : ''}" data-action="agent-pick" data-name="${esc(x.name)}">
        <div class="li-top"><span class="li-id mono">${esc(x.name)}</span>${x.model ? `<span class="li-meta chip">${esc(x.model)}</span>` : ''}</div>
        <div class="li-title">${esc(x.description)}</div></button>`).join('')}</div>
    </aside>
    <section class="content">${a ? agentForm(a) : '<p class="empty">Pick an agent to edit it, or make a new one.</p>'}</section></div>`;
}

function agentForm(a) {
  const used = (S.wf?.steps || []).filter(s => s.agent === a.name).map(s => s.title);
  const otherTools = a.tools.filter(t => !TOOLS.includes(t));
  const models = [['', 'Default'], ['sonnet', 'Sonnet'], ['opus', 'Opus'], ['haiku', 'Haiku'], ['fable', 'Fable']];
  return `<form class="form-narrow" id="agent-form">
    <div class="row" style="margin-bottom:4px"><h2 class="grow">${S.agentNew ? 'New agent' : esc(a.name)}</h2>${S.agentNew ? '' : `<span class="muted mono">${esc(a.file)}</span>`}</div>
    <p class="muted">An agent is a role: its instructions, the tools it may use and the commands it may run. Workflow steps pick an agent and give it a task.${used.length ? ` Used in: <b>${used.map(esc).join(', ')}</b>.` : ''}</p>
    <div class="grid2">
      <label class="field"><span>Name</span><input type="text" data-agent="name" value="${esc(a.name)}" ${S.agentNew ? '' : 'readonly'} placeholder="for example api-tester"></label>
      <label class="field"><span>Model</span><select data-agent="model">${models.map(([v, l]) => `<option value="${v}" ${a.model === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    </div>
    <label class="field"><span>Description</span><input type="text" data-agent="description" value="${esc(a.description)}"><small>One line: what this agent does.</small></label>
    <div class="field"><span>Tools</span><div class="checks">${TOOLS.map(t => `<label class="check"><input type="checkbox" data-agent-tool="${t}" ${a.tools.includes(t) ? 'checked' : ''}> ${t}</label>`).join('')}</div>
      <input type="text" data-agent="otherTools" value="${esc(otherTools.join(', '))}" placeholder="Other tools, comma-separated (for example an MCP server's tools)" style="margin-top:6px">
      <small>With Bash ticked, the agent can only run the commands listed below. Anything else is blocked.</small></div>
    <label class="field"><span>Commands it may run</span><textarea class="code" rows="3" data-agent="allowedCommands">${esc(a.allowedCommands.join('\n'))}</textarea><small>One per line, * as a wildcard. For example: npx playwright test *</small></label>
    <label class="field"><span>Instructions</span><textarea class="code" rows="22" data-agent="prompt">${esc(a.prompt)}</textarea></label>
    <div class="row"><button class="btn primary" type="submit">${S.agentNew ? 'Create agent' : 'Save agent'}</button><span class="dirty" id="agent-dirty" ${S.agentDirty ? '' : 'hidden'}>Unsaved changes</span><span class="spacer"></span>${S.agentNew ? '' : '<button class="btn danger" type="button" data-action="agent-delete">Delete agent</button>'}</div>
  </form>`;
}

function onAgentField(t) {
  const a = S.agentDraft;
  if (t.dataset.agentTool) {
    const tool = t.dataset.agentTool;
    a.tools = t.checked ? [...new Set([...a.tools, tool])] : a.tools.filter(x => x !== tool);
  } else if (t.dataset.agent === 'otherTools') {
    a.tools = [...a.tools.filter(x => TOOLS.includes(x)), ...t.value.split(',').map(x => x.trim()).filter(Boolean)];
  } else if (t.dataset.agent === 'allowedCommands') {
    a.allowedCommands = t.value.split('\n').map(x => x.trim()).filter(Boolean);
  } else {
    a[t.dataset.agent] = t.value;
  }
  S.agentDirty = true;
  $('#agent-dirty')?.removeAttribute('hidden');
}

// ---------- Defects tab ----------

function renderDefects() {
  const all = S.defects;
  const count = s => all.filter(d => d.status === s).length;
  const rows = all.filter(d => S.defectFilter === 'all' || d.status === S.defectFilter).slice().reverse();
  const sev = s => chip([s || '—', s === 'Critical' ? 'red' : s === 'Major' ? 'amber' : '']);
  main.innerHTML = `<div class="content">
    <div class="toolbar"><h2 class="grow">Defects</h2>
      <select id="defect-filter" style="width:auto"><option value="all">All statuses</option>${DEFECT_STATUSES.map(s => `<option ${S.defectFilter === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <a class="btn small" href="/raw/playbook/defects/defects.json?download">Download JSON</a></div>
    <div class="stat-row">${['Open', 'In progress', 'Fixed', 'Closed'].map(s => `<div class="stat"><b>${count(s)}</b><span>${s}</span></div>`).join('')}<div class="stat"><b>${all.length}</b><span>Total</span></div></div>
    ${rows.length ? `<table class="grid"><thead><tr><th>ID</th><th>Title</th><th>Severity</th><th>Priority</th><th>Status</th><th>Test case</th><th>Run</th><th>Found on</th><th>Created</th></tr></thead><tbody>
      ${rows.map(d => `<tr class="clickable" data-action="defect-open" data-id="${esc(d.id)}">
        <td class="mono">${esc(d.id)}</td><td>${esc(d.title)} ${d.simulated ? '<span class="chip">simulated</span>' : ''}</td><td>${sev(d.severity)}</td><td>${esc(d.priority)}</td>
        <td><select data-defect-status="${esc(d.id)}">${DEFECT_STATUSES.map(s => `<option ${s === d.status ? 'selected' : ''}>${s}</option>`).join('')}</select></td>
        <td class="mono">${esc(d.testCase)}</td><td><a href="#runs/${encodeURIComponent(d.run || '')}">${esc(d.run)}</a></td><td class="muted">${esc(d.release)}</td><td class="muted">${esc(dateTime(d.createdAt))}</td></tr>`).join('')}
      </tbody></table>`
      : `<div class="box empty">${all.length ? 'No defects with this status.' : 'No defects yet. When you approve a triage step, its drafted product bugs land here.'}<br><br>Stored in <span class="mono">playbook/defects/defects.json</span>, with fields that map onto Jira.</div>`}
  </div>`;
}

function jiraJSON(d) {
  return {
    fields: {
      project: { key: 'YOUR-PROJECT-KEY' }, issuetype: { name: 'Bug' }, summary: d.title,
      priority: { name: d.priority }, labels: d.labels || [],
      description: `Steps to reproduce:\n${(d.steps || []).map((s, i) => `${i + 1}. ${s}`).join('\n')}\n\nExpected: ${d.expected}\nActual: ${d.actual}\n\nFound by ${d.story} / ${d.testCase} on ${d.release}\nEvidence: ${(d.evidence || []).join(', ') || 'none'}`,
    },
  };
}

function openDefect(id) {
  const d = S.defects.find(x => x.id === id);
  if (!d) return;
  const ev = (d.evidence || []).map(p => `<li><a href="${rawUrl(p)}" target="_blank" rel="noopener">${esc(p)}</a></li>`).join('');
  modal(`${d.id}: ${d.title}`, `
    <div class="row wrap" style="margin-bottom:14px">${chip([d.status, d.status === 'Open' ? 'amber' : d.status === 'Closed' ? 'green' : ''])}<span class="chip">Severity: ${esc(d.severity)}</span><span class="chip">Priority: ${esc(d.priority)}</span>${d.component ? `<span class="chip">${esc(d.component)}</span>` : ''}${d.simulated ? '<span class="chip">simulated</span>' : ''}</div>
    <div class="grid2"><div><div class="section-title">Found by</div><p>${esc(d.story)} · ${esc(d.testCase)} · run <a href="#runs/${encodeURIComponent(d.run || '')}" data-action="modal-close">${esc(d.run)}</a></p></div><div><div class="section-title">Found on</div><p>${esc(d.release)}</p></div></div>
    <div class="section-title">Steps to reproduce</div><ol>${(d.steps || []).map(s => `<li>${esc(s)}</li>`).join('')}</ol>
    <div class="grid2"><div><div class="section-title">Expected</div><p>${esc(d.expected)}</p></div><div><div class="section-title">Actual</div><p>${esc(d.actual)}</p></div></div>
    <div class="section-title">Evidence</div>${ev ? `<ul>${ev}</ul>` : '<p class="muted">None attached.</p>'}`,
    { foot: `<button class="btn" data-action="copy-jira" data-id="${esc(d.id)}">Copy as Jira issue JSON</button><button class="btn primary" data-action="modal-close">Close</button>` });
}

// ---------- files ----------

async function viewFile(p) {
  const ext = (p.split('.').pop() || '').toLowerCase();
  const raw = rawUrl(p);
  const foot = `<a class="btn small" href="${raw}" target="_blank" rel="noopener">Open raw ↗</a>`;
  if (ext === 'html') { window.open(raw, '_blank', 'noopener'); return; }
  if (['png', 'jpg', 'jpeg', 'svg'].includes(ext)) return modal(p, `<img src="${raw}" alt="${esc(p)}" style="max-width:100%">`, { foot });
  if (['zip', 'webm'].includes(ext)) return modal(p, `<p>This file can't be shown here. <a href="${raw}?download">Download it</a>${ext === 'zip' ? ' and open it at trace.playwright.dev' : ''}.</p>`, { narrow: true });
  const f = await api(`/api/file?path=${encodeURIComponent(p)}`);
  let body;
  if (ext === 'md') body = `<div class="md">${md(f.content)}</div>`;
  else if (ext === 'json') {
    try { body = `<pre class="raw">${esc(JSON.stringify(JSON.parse(f.content), null, 2))}</pre>`; }
    catch { body = `<pre class="raw">${esc(f.content)}</pre>`; }
  } else body = `<pre class="raw">${esc(f.content)}</pre>`;
  if (f.truncated) body = '<div class="notice">Showing the first 400 KB.</div>' + body;
  modal(p, body, { foot });
}

// ---------- rendering and routing ----------

function render() {
  $$('.tabs a').forEach(a => a.classList.toggle('active', a.dataset.tab === S.tab));
  if (S.tab === 'runs') renderRuns();
  else if (S.tab === 'workflow') renderWorkflow();
  else if (S.tab === 'agents') renderAgents();
  else renderDefects();
}

async function route() {
  const [tab, rawId] = location.hash.slice(1).split('/');
  S.tab = TABS.includes(tab) ? tab : 'runs';
  if (S.tab === 'runs') {
    const id = rawId ? decodeURIComponent(rawId) : null;
    if (id && id !== S.runId) await selectRun(id).catch(e => toast(e.message, 'error'));
    else if (!id && !S.runId && !S.newRun) {
      const pick = S.runs.find(r => r.waiting) || S.runs[0];
      if (pick) await selectRun(pick.id);
      else S.newRun = true;
    }
  }
  if (S.tab === 'agents' && !S.agentDraft && S.agents.length) pickAgent(S.agentSel || S.agents[0].name);
  render();
}

// ---------- events ----------

const actions = {
  'toggle-pop': el => {
    const pop = $(`#${el.dataset.pop}`);
    const show = pop.hidden;
    $$('.pop').forEach(p => { p.hidden = true; });
    if (show) { pop.innerHTML = el.dataset.pop === 'app-pop' ? appPop() : claudePop(); pop.hidden = false; }
  },
  'app-start': async () => {
    const target = $('input[name=app-target]:checked')?.value || 'v1';
    const r = await api('/api/app', { method: 'POST', body: { target } });
    S.app = r;
    renderPills();
    toast(r.note || `ShopLab started: ${r.label}`, r.note ? 'error' : 'ok');
  },
  'app-stop': async () => { S.app = await api('/api/app/stop', { method: 'POST', body: {} }); renderPills(); },
  'claude-check': async () => {
    S.claudeChecking = true;
    renderPills();
    try { S.claude = await api('/api/claude/check', { method: 'POST', body: {} }); }
    finally { S.claudeChecking = false; renderPills(); }
  },
  'modal-close': () => closeModal(),
  'modal-back': (el, e) => { if (e.target === el) closeModal(); },

  // runs
  'new-run': () => { Object.assign(S, { newRun: true, runId: null, run: null }); history.replaceState(null, '', '#runs'); renderRuns(); },
  'cancel-new-run': async () => { S.newRun = false; S.runId = null; await route(); },
  'open-run': async el => { location.hash = `#runs/${encodeURIComponent(el.dataset.id)}`; },
  'select-node': el => {
    const id = el.dataset.step;
    if (S.tab === 'workflow') {
      S.wfSel = id;
      $('#wf-flow').innerHTML = flowHTML(S.wf.steps, { selected: id });
      $('#wf-editor').innerHTML = wfEditor();
      return;
    }
    S.stepSel = id;
    S.stepPinned = true;
    S.reject = null;
    S.runTabPinned = false;
    S.runTab = defaultTab();
    $('#run-flow').innerHTML = flowHTML(S.run.steps, { state: S.run.state, selected: id });
    renderPanel();
  },
  'run-tab': el => { S.runTab = el.dataset.tab; S.runTabPinned = true; renderPanel(); },
  'run-view': el => { S.runView = el.dataset.view; renderRunMain(); },
  'toggle': el => {
    const k = el.dataset.key;
    if (S.open.has(k)) S.open.delete(k); else S.open.add(k);
    paintReport();
  },
  'run-live': async () => {
    if (S.claude?.checked && !S.claude.ok) return toast("Claude isn't signed in, so Live can't run. Open Terminal, run claude and type /login, then click the Claude pill to check again.", 'error');
    if (!confirm('Redo this run in Live mode?\n\nEvery step runs again with Claude, starting from step 1. Feedback you already gave is kept and goes to the agents. This uses your Claude plan.')) return;
    await api(`/api/runs/${S.run.id}/live`, { method: 'POST', body: {} });
    S.runView = 'steps';
    S.stepPinned = false;
    renderRunMain();
    toast('Switched to Live. Step 1 is starting with Claude.', 'ok');
  },
  'approve': async () => { S.stepPinned = false; await api(`/api/runs/${S.run.id}/steps/${S.stepSel}/approve`, { method: 'POST', body: {} }); toast('Approved. The next step is starting.', 'ok'); },
  'open-reject': () => { S.reject = { step: S.stepSel, text: '', target: S.stepSel, live: false }; renderPanel(); $('#reject-text')?.focus(); },
  'cancel-reject': () => { S.reject = null; renderPanel(); },
  'send-back': async () => {
    const body = { feedback: $('#reject-text').value, target: $('#reject-target').value, live: !!$('#reject-live')?.checked };
    if (!body.feedback.trim()) { $('#reject-text').focus(); return toast('Write what should change, so the agent knows what to fix.', 'error'); }
    if (body.live && S.claude?.checked && !S.claude.ok) return toast("Claude isn't signed in, so Live can't run. Sign in first, or untick the Live box.", 'error');
    const sim = S.run.mode !== 'live';
    S.reject = null;
    S.stepPinned = false;
    await api(`/api/runs/${S.run.id}/steps/${S.stepSel}/reject`, { method: 'POST', body });
    toast(body.live ? 'Sent back, and the run is now Live: step 1 is starting with Claude.'
      : sim ? 'Sent back. This is a Simulate run, so the sample comes back unchanged. Use Redo in Live to have Claude act on it.'
      : 'Sent back with your feedback. The agent gets it when the step runs again.', body.live || !sim ? 'ok' : '');
  },
  'retry': async () => { S.stepPinned = false; await api(`/api/runs/${S.run.id}/steps/${S.stepSel}/retry`, { method: 'POST', body: {} }); },
  'skip': async () => {
    if (!confirm('Skip this step? The steps after it will start as if it was approved.')) return;
    await api(`/api/runs/${S.run.id}/steps/${S.stepSel}/skip`, { method: 'POST', body: {} });
  },
  'run-pause': async () => { await api(`/api/runs/${S.run.id}/pause`, { method: 'POST', body: {} }); },
  'run-resume': async () => { await api(`/api/runs/${S.run.id}/resume`, { method: 'POST', body: {} }); },
  'run-stop': async () => {
    if (!confirm('Stop this run? Running agents are stopped now. You can resume and retry later.')) return;
    await api(`/api/runs/${S.run.id}/stop`, { method: 'POST', body: {} });
  },
  'view-file': async (el, e) => { e.preventDefault(); await viewFile(el.dataset.path); },
  'load-run-files': async () => {
    const files = await api(`/api/runs/${encodeURIComponent(S.run.id)}/files`);
    $('#run-files').innerHTML = `<ul class="files">${files.map(f => `<li><a href="#" data-action="view-file" data-path="${esc(f.path)}">${esc(f.path.replace(`playbook/runs/${S.run.id}/`, ''))}</a><span class="muted">${size(f.size)}</span></li>`).join('') || '<li class="muted">No files yet.</li>'}</ul>`;
  },

  // workflow
  'wf-pick': el => { S.wfSel = el.dataset.step; renderWorkflow(); },
  'wf-unpick': () => { S.wfSel = null; renderWorkflow(); },
  'wf-add': () => {
    let n = S.wf.steps.length + 1;
    while (S.wf.steps.some(s => s.id === `step-${n}`)) n++;
    const last = S.wf.steps[S.wf.steps.length - 1];
    S.wf.steps.push({ id: `step-${n}`, title: 'New step', agent: '', after: last ? [last.id] : [], approval: true, outputs: [], task: '' });
    S.wfSel = `step-${n}`;
    wfChanged();
    renderWorkflow();
  },
  'wf-move': el => {
    const i = S.wf.steps.findIndex(s => s.id === S.wfSel);
    const j = i + Number(el.dataset.dir);
    if (j < 0 || j >= S.wf.steps.length) return;
    [S.wf.steps[i], S.wf.steps[j]] = [S.wf.steps[j], S.wf.steps[i]];
    wfChanged({ editor: true });
  },
  'wf-delete-step': () => {
    const s = curStep();
    if (!confirm(`Delete the step “${s.title}”?`)) return;
    S.wf.steps = S.wf.steps.filter(x => x !== s);
    for (const x of S.wf.steps) {
      x.after = x.after.filter(a => a !== s.id);
      if (x.loopBack?.to === s.id) delete x.loopBack;
    }
    S.wfSel = null;
    wfChanged();
    renderWorkflow();
  },
  'wf-save': async () => {
    try {
      await api(`/api/workflows/${S.wfId}`, { method: 'PUT', body: S.wf });
    } catch (e) {
      const r = await api('/api/workflows/validate', { method: 'POST', body: S.wf }).catch(() => null);
      if (r) { S.wfErrors = r.errors; $('#wf-errors').innerHTML = errorsHTML(); }
      throw e;
    }
    S.wfDirty = false;
    S.wfErrors = [];
    S.workflows = await api('/api/workflows');
    renderWorkflow();
    toast('Workflow saved. New runs will use it.', 'ok');
  },
  'wf-revert': async () => { if (!confirm('Discard your unsaved changes?')) return; await loadWorkflow(S.wfId); renderWorkflow(); },
  'wf-new': () => {
    modal('New workflow', `
      <label class="field"><span>Name</span><input type="text" id="nw-name" placeholder="for example Smoke tests only"></label>
      <label class="field"><span>ID</span><input type="text" id="nw-id" placeholder="smoke-tests"><small>Lowercase letters, numbers and dashes. Saved as playbook/workflows/&lt;id&gt;.json.</small></label>
      <div class="field"><span>Start from</span>
        <label class="check"><input type="radio" name="nw-from" value="copy" checked><span>A copy of “${esc(S.wf.name)}”</span></label>
        <label class="check"><input type="radio" name="nw-from" value="one"><span>A single step</span></label></div>`,
    { narrow: true, foot: '<button class="btn ghost" data-action="modal-close">Cancel</button><button class="btn primary" data-action="wf-create">Create</button>' });
    $('#nw-name').addEventListener('input', e => { $('#nw-id').value = e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); });
  },
  'wf-create': async () => {
    const id = $('#nw-id').value.trim();
    const name = $('#nw-name').value.trim() || id;
    const from = $('input[name=nw-from]:checked').value;
    const steps = from === 'copy' ? clone(S.wf.steps)
      : [{ id: 'step-1', title: 'First step', agent: S.agents[0]?.name || '', after: [], approval: true, outputs: [], task: 'Describe what this agent should do.' }];
    await api('/api/workflows', { method: 'POST', body: { id, workflow: { name, description: '', steps } } });
    closeModal();
    S.workflows = await api('/api/workflows');
    await loadWorkflow(id);
    renderWorkflow();
    toast(`Workflow “${name}” created.`, 'ok');
  },
  'edit-agent': (el, e) => { e.preventDefault(); pickAgent(el.dataset.name); location.hash = '#agents'; },

  // agents
  'agent-pick': el => {
    if (S.agentDirty && !confirm('Discard unsaved changes to this agent?')) return;
    pickAgent(el.dataset.name);
    renderAgents();
  },
  'agent-new': () => {
    if (S.agentDirty && !confirm('Discard unsaved changes to this agent?')) return;
    S.agentNew = true;
    S.agentDirty = false;
    S.agentDraft = { name: '', description: '', model: '', tools: ['Read', 'Write', 'Glob', 'Grep'], allowedCommands: [], prompt: 'You are … in a multi-agent test automation playbook.\n\n## What you get\n\n## What you write\n\n## Rules\n' };
    renderAgents();
  },
  'agent-delete': async () => {
    if (!confirm(`Delete the agent “${S.agentDraft.name}”? Its file in .claude/agents/ is removed.`)) return;
    await api(`/api/agents/${S.agentDraft.name}`, { method: 'DELETE' });
    S.agents = await api('/api/agents');
    S.agentDraft = null;
    S.agentSel = null;
    S.agentDirty = false;
    if (S.agents.length) pickAgent(S.agents[0].name);
    renderAgents();
    toast('Agent deleted.', 'ok');
  },

  // defects
  'defect-open': (el, e) => { if (e.target.closest('select, a')) return; openDefect(el.dataset.id); },
  'copy-jira': async el => {
    const d = S.defects.find(x => x.id === el.dataset.id);
    await navigator.clipboard.writeText(JSON.stringify(jiraJSON(d), null, 2));
    toast('Copied. Paste it into a Jira API call or keep it for the Jira step later.', 'ok');
  },
};

document.addEventListener('click', guard(async e => {
  if (!e.target.closest('.pop-wrap')) $$('.pop').forEach(p => { p.hidden = true; });
  const el = e.target.closest('[data-action]');
  if (!el || !actions[el.dataset.action]) return;
  if (el.tagName === 'A' && el.getAttribute('href') === '#') e.preventDefault();
  await actions[el.dataset.action](el, e);
}));

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeModal(); $$('.pop').forEach(p => { p.hidden = true; }); }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.classList?.contains('node')) { e.preventDefault(); e.target.click(); }
});

document.addEventListener('input', e => {
  const t = e.target;
  if (t.type === 'checkbox' || t.type === 'radio' || t.tagName === 'SELECT') return; // handled on change
  if (t.dataset.wf) { S.wf[t.dataset.wf] = t.value; wfChanged(); }
  else if (t.dataset.stepField) onStepField(t);
  else if (t.dataset.loop) {
    const lb = curStep().loopBack;
    lb[t.dataset.loop] = t.dataset.loop === 'max' ? Math.max(1, Math.min(10, Number(t.value) || 1)) : t.value;
    wfChanged();
  } else if (t.id === 'reject-text' && S.reject) S.reject.text = t.value;
  else if (t.dataset.agent) onAgentField(t);
});

document.addEventListener('change', guard(async e => {
  const t = e.target;
  if (t.id === 'wf-select') {
    if (S.wfDirty && !confirm('Discard unsaved changes to this workflow?')) { t.value = S.wfId; return; }
    await loadWorkflow(t.value);
    renderWorkflow();
  } else if (t.dataset.after !== undefined) {
    const s = curStep();
    s.after = t.checked ? [...new Set([...s.after, t.dataset.after])] : s.after.filter(a => a !== t.dataset.after);
    wfChanged();
  } else if (t.dataset.toggle === 'loop') {
    const s = curStep();
    if (t.checked) {
      const anc = [...ancestorsOf(S.wf.steps, s.id)];
      s.loopBack = { to: S.wf.steps.filter(x => anc.includes(x.id)).pop()?.id || s.id, file: '', when: '', max: 2 };
    } else delete s.loopBack;
    wfChanged({ editor: true });
  } else if (t.dataset.loop) {
    curStep().loopBack[t.dataset.loop] = t.value;
    wfChanged();
  } else if (t.dataset.stepField) onStepField(t);
  else if (t.id === 'reject-target' && S.reject) S.reject.target = t.value;
  else if (t.id === 'reject-live' && S.reject) S.reject.live = t.checked;
  else if (t.dataset.agentTool || t.dataset.agent) onAgentField(t);
  else if (t.id === 'defect-filter') { S.defectFilter = t.value; renderDefects(); }
  else if (t.dataset.defectStatus) {
    const bug = await api(`/api/defects/${t.dataset.defectStatus}`, { method: 'PATCH', body: { status: t.value } });
    S.defects = S.defects.map(d => (d.id === bug.id ? bug : d));
    updateBadges();
    toast(`${bug.id} is now ${bug.status}.`, 'ok');
  }
}));

// Re-render a step panel that was kept as-is while you were typing.
document.addEventListener('focusout', () => {
  setTimeout(() => {
    if (!S.panelStale || S.tab !== 'runs') return;
    const a = document.activeElement;
    if ($('#step-panel')?.contains(a) && /^(TEXTAREA|INPUT|SELECT)$/.test(a.tagName)) return;
    renderPanel();
  }, 0);
});

document.addEventListener('submit', guard(async e => {
  e.preventDefault();
  if (e.target.id === 'new-run-form') {
    const f = new FormData(e.target);
    const body = Object.fromEntries(f.entries());
    const btn = e.target.querySelector('button[type=submit]');
    btn.disabled = true;
    try {
      const run = await api('/api/runs', { method: 'POST', body });
      if (!S.runs.some(r => r.id === run.id)) S.runs.unshift(summarize(run));
      S.newRun = false;
      location.hash = `#runs/${encodeURIComponent(run.id)}`;
      toast(`${run.id} started.`, 'ok');
    } finally { btn.disabled = false; }
  } else if (e.target.id === 'agent-form') {
    const a = S.agentDraft;
    const saved = S.agentNew
      ? await api('/api/agents', { method: 'POST', body: a })
      : await api(`/api/agents/${a.name}`, { method: 'PUT', body: a });
    S.agents = await api('/api/agents');
    pickAgent(saved.name);
    renderAgents();
    toast(`Agent “${saved.name}” saved to ${saved.file}.`, 'ok');
  }
}));

window.addEventListener('beforeunload', e => { if (S.wfDirty || S.agentDirty) e.preventDefault(); });
window.addEventListener('hashchange', () => route());

// ---------- live updates ----------

const handlers = {
  run: ({ run }) => {
    const i = S.runs.findIndex(r => r.id === run.id);
    if (i >= 0) S.runs[i] = summarize(run); else S.runs.unshift(summarize(run));
    updateBadges();
    if (S.tab === 'runs') renderRunList();
    if (run.id !== S.runId) return;
    const before = S.stepSel;
    S.run = run;
    autoSelectStep();
    if (S.stepSel !== before) { S.reject = null; S.runTabPinned = false; }
    if (!S.runTabPinned) S.runTab = defaultTab();
    if (S.tab === 'runs' && !S.newRun) updateRunView();
  },
  log: ({ runId, stepId, entry }) => {
    const k = `${runId}/${stepId}`;
    if (S.logs[k]) S.logs[k].push(entry);
    if (S.tab !== 'runs' || runId !== S.runId || stepId !== S.stepSel || S.runTab !== 'log') return;
    const log = $('#log');
    if (!log || !S.logs[k]) return;
    const atBottom = log.scrollTop + log.clientHeight >= log.scrollHeight - 40;
    if (log.querySelector('.l.res:only-child')) log.innerHTML = '';
    log.insertAdjacentHTML('beforeend', logLine(entry));
    if (atBottom) log.scrollTop = log.scrollHeight;
  },
  app: ({ app }) => { S.app = app; renderPills(); },
  claude: ({ claude }) => { S.claude = claude; renderPills(); },
  defects: async () => {
    S.defects = await api('/api/defects');
    updateBadges();
    if (S.tab === 'defects') renderDefects();
    else if (S.tab === 'runs' && S.run) ensureReport(true);
  },
};

function connect() {
  const es = new EventSource('/api/events');
  let first = true;
  es.onopen = guard(async () => {
    if (first) { first = false; return; }
    // reconnected (for example after a console restart): refresh everything
    const [runs, defects, app, claude] = await Promise.all([api('/api/runs'), api('/api/defects'), api('/api/app'), api('/api/claude')]);
    Object.assign(S, { runs, defects, app, claude, logs: {} });
    if (S.runId && runs.some(r => r.id === S.runId)) S.run = await api(`/api/runs/${encodeURIComponent(S.runId)}`);
    else if (S.runId) { Object.assign(S, { runId: null, run: null, newRun: !runs.length }); history.replaceState(null, '', `#${S.tab}`); }
    renderPills();
    updateBadges();
    await route();
  });
  es.onmessage = ev => { const msg = JSON.parse(ev.data); handlers[msg.type]?.(msg); };
}

// ---------- start ----------

(async function init() {
  try {
    const [meta, agents, workflows, runs, defects, app, claude] = await Promise.all([
      api('/api/meta'), api('/api/agents'), api('/api/workflows'), api('/api/runs'), api('/api/defects'), api('/api/app'), api('/api/claude'),
    ]);
    Object.assign(S, { meta, agents, workflows, runs, defects, app, claude });
    if (!workflows.some(w => w.id === S.wfId) && workflows[0]) S.wfId = workflows[0].id;
    await loadWorkflow(S.wfId).catch(() => {});
    renderPills();
    updateBadges();
    connect();
    await route();
  } catch (e) {
    main.innerHTML = `<div class="content"><div class="errors">The console couldn't load: ${esc(e.message)}</div></div>`;
  }
}());
