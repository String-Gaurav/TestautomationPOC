// Files the console reads and writes: agents (.claude/agents/*.md), workflows, runs and defects.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const AGENTS_DIR = path.join(ROOT, '.claude', 'agents');
export const PLAYBOOK_DIR = path.join(ROOT, 'playbook');
export const WORKFLOWS_DIR = path.join(PLAYBOOK_DIR, 'workflows');
export const RUNS_DIR = path.join(PLAYBOOK_DIR, 'runs');
export const DEFECTS_FILE = path.join(PLAYBOOK_DIR, 'defects', 'defects.json');

export const AGENT_NAME = /^[a-z0-9][a-z0-9-]{0,48}$/;
export const STEP_ID = /^[a-z0-9][a-z0-9-]{0,30}$/;
export const RUN_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,48}$/;
export const WORKFLOW_ID = /^[a-z0-9][a-z0-9-]{0,40}$/;

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export const now = () => new Date().toISOString();

export function readJSON(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}

export function writeJSON(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n');
  fs.renameSync(tmp, file);
}

/** Resolves a project-relative path and makes sure it stays inside one of the allowed folders. */
export function safePath(rel, allowed = ['playbook', '.github', '.claude/agents']) {
  const abs = path.resolve(ROOT, String(rel || ''));
  const ok = allowed.some(dir => {
    const base = path.join(ROOT, dir);
    return abs === base || abs.startsWith(base + path.sep);
  });
  if (!ok) throw new HttpError(403, `Not allowed: ${rel}`);
  return abs;
}

// ---------- agents ----------

const list = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean);

function parseAgent(file) {
  const text = fs.readFileSync(file, 'utf8');
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  const meta = {};
  if (m) {
    for (const line of m[1].split(/\r?\n/)) {
      const i = line.indexOf(':');
      if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
  }
  return {
    name: meta.name || path.basename(file, '.md'),
    description: meta.description || '',
    model: meta.model || '',
    tools: list(meta.tools),
    allowedCommands: list(meta['allowed-commands']),
    prompt: (m ? m[2] : text).trim(),
    file: path.relative(ROOT, file),
  };
}

export function listAgents() {
  if (!fs.existsSync(AGENTS_DIR)) return [];
  return fs.readdirSync(AGENTS_DIR).filter(f => f.endsWith('.md')).sort()
    .map(f => parseAgent(path.join(AGENTS_DIR, f)));
}

export function getAgent(name) {
  if (!AGENT_NAME.test(name || '')) return null;
  const file = path.join(AGENTS_DIR, `${name}.md`);
  return fs.existsSync(file) ? parseAgent(file) : null;
}

export function saveAgent(a, { create = false } = {}) {
  if (!AGENT_NAME.test(a.name || '')) throw new HttpError(400, 'Agent name: lowercase letters, numbers and dashes only.');
  const file = path.join(AGENTS_DIR, `${a.name}.md`);
  if (create && fs.existsSync(file)) throw new HttpError(409, `An agent named "${a.name}" already exists.`);
  if (!create && !fs.existsSync(file)) throw new HttpError(404, `No agent named "${a.name}".`);
  const one = s => String(s ?? '').replace(/\r?\n/g, ' ').trim();
  const tools = (a.tools || []).map(one).filter(Boolean);
  const cmds = (a.allowedCommands || []).map(one).filter(Boolean);
  if (cmds.some(c => c.includes(','))) throw new HttpError(400, 'Allowed commands cannot contain commas.');
  if (!String(a.prompt || '').trim()) throw new HttpError(400, 'Instructions cannot be empty.');
  const lines = ['---', `name: ${a.name}`, `description: ${one(a.description)}`];
  if (tools.length) lines.push(`tools: ${tools.join(', ')}`);
  if (cmds.length) lines.push(`allowed-commands: ${cmds.join(', ')}`);
  if (one(a.model)) lines.push(`model: ${one(a.model)}`);
  lines.push('---', '', String(a.prompt).trim(), '');
  fs.mkdirSync(AGENTS_DIR, { recursive: true });
  fs.writeFileSync(file, lines.join('\n'));
  return parseAgent(file);
}

export function deleteAgent(name) {
  const file = path.join(AGENTS_DIR, `${name}.md`);
  if (!AGENT_NAME.test(name) || !fs.existsSync(file)) throw new HttpError(404, `No agent named "${name}".`);
  fs.unlinkSync(file);
}

// ---------- workflows ----------

export function listWorkflows() {
  if (!fs.existsSync(WORKFLOWS_DIR)) return [];
  return fs.readdirSync(WORKFLOWS_DIR).filter(f => f.endsWith('.json')).sort().map(f => {
    const id = f.replace(/\.json$/, '');
    const wf = readJSON(path.join(WORKFLOWS_DIR, f), {});
    return { id, name: wf.name || id, steps: (wf.steps || []).length };
  });
}

export function getWorkflow(id) {
  if (!WORKFLOW_ID.test(id || '')) throw new HttpError(400, 'Bad workflow id.');
  const wf = readJSON(path.join(WORKFLOWS_DIR, `${id}.json`), null);
  if (!wf) throw new HttpError(404, `No workflow "${id}".`);
  return { id, ...wf };
}

export function saveWorkflow(id, wf, { create = false } = {}) {
  if (!WORKFLOW_ID.test(id || '')) throw new HttpError(400, 'Workflow id: lowercase letters, numbers and dashes only.');
  const file = path.join(WORKFLOWS_DIR, `${id}.json`);
  if (create && fs.existsSync(file)) throw new HttpError(409, `A workflow named "${id}" already exists.`);
  const clean = normalizeWorkflow(wf);
  const errors = validateWorkflow(clean);
  if (errors.length) throw new HttpError(400, errors.join(' '));
  writeJSON(file, clean);
  return { id, ...clean };
}

function normalizeWorkflow(wf) {
  return {
    name: String(wf.name || 'Untitled workflow').trim(),
    description: String(wf.description || '').trim(),
    steps: (wf.steps || []).map(s => {
      const step = {
        id: String(s.id || '').trim(),
        title: String(s.title || s.id || '').trim(),
        agent: String(s.agent || '').trim(),
        after: [...new Set((s.after || []).map(String))],
        approval: s.approval !== false,
        outputs: (s.outputs || []).map(o => String(o).trim()).filter(Boolean),
        task: String(s.task || '').trim(),
      };
      if (s.loopBack?.to) {
        step.loopBack = {
          to: String(s.loopBack.to),
          file: String(s.loopBack.file || '').trim(),
          when: String(s.loopBack.when || '').trim(),
          max: Math.max(1, Math.min(10, Number(s.loopBack.max) || 2)),
        };
      }
      if (s.onApprove) step.onApprove = String(s.onApprove);
      return step;
    }),
  };
}

export function ancestorsOf(steps, id) {
  const byId = Object.fromEntries(steps.map(s => [s.id, s]));
  const seen = new Set();
  const walk = x => { for (const d of byId[x]?.after || []) if (!seen.has(d)) { seen.add(d); walk(d); } };
  walk(id);
  return seen;
}

export function descendantsOf(steps, id) {
  const seen = new Set();
  const walk = x => { for (const s of steps) if (s.after.includes(x) && !seen.has(s.id)) { seen.add(s.id); walk(s.id); } };
  walk(id);
  return seen;
}

export function validateWorkflow(wf) {
  const errors = [];
  const steps = wf.steps || [];
  if (!steps.length) errors.push('Add at least one step.');
  const ids = new Set();
  for (const s of steps) {
    if (!STEP_ID.test(s.id)) errors.push(`Step id "${s.id}": use lowercase letters, numbers and dashes.`);
    if (ids.has(s.id)) errors.push(`Two steps share the id "${s.id}".`);
    ids.add(s.id);
    if (!s.agent) errors.push(`Step "${s.title || s.id}" has no agent.`);
    if (!s.task) errors.push(`Step "${s.title || s.id}" has no task.`);
  }
  for (const s of steps) {
    for (const d of s.after) {
      if (d === s.id) errors.push(`Step "${s.title}" can't run after itself.`);
      else if (!ids.has(d)) errors.push(`Step "${s.title}" runs after "${d}", which doesn't exist.`);
    }
  }
  // cycle check
  const state = {};
  const byId = Object.fromEntries(steps.map(s => [s.id, s]));
  const visit = id => {
    if (state[id] === 1) return true;
    if (state[id] === 2) return false;
    state[id] = 1;
    for (const d of byId[id]?.after || []) if (byId[d] && visit(d)) return true;
    state[id] = 2;
    return false;
  };
  if (steps.some(s => visit(s.id))) errors.push('The "runs after" links form a loop. Use an automatic send-back for loops instead.');
  for (const s of steps) {
    if (!s.loopBack) continue;
    if (!ids.has(s.loopBack.to)) errors.push(`Step "${s.title}" sends back to "${s.loopBack.to}", which doesn't exist.`);
    else if (s.loopBack.to !== s.id && !ancestorsOf(steps, s.id).has(s.loopBack.to)) errors.push(`Step "${s.title}" can only send back to itself or a step before it.`);
    if (!s.loopBack.when) errors.push(`Step "${s.title}": the automatic send-back needs the text to look for.`);
  }
  return errors;
}

/** Steps grouped into levels: a step sits one level below the deepest step it runs after. */
export function levelsOf(steps) {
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

// ---------- defects ----------

export function listDefects() {
  const all = readJSON(DEFECTS_FILE, []);
  return Array.isArray(all) ? all : [];
}

export function saveDefects(all) { writeJSON(DEFECTS_FILE, all); }
