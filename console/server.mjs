#!/usr/bin/env node
// QA Playbook Console: design the agent workflow, start runs from a user story,
// watch each agent work and approve every step before the next one starts.
//
//   node console/server.mjs        → http://localhost:4300
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ROOT, HttpError, safePath, listAgents, getAgent, saveAgent, deleteAgent,
  listWorkflows, getWorkflow, saveWorkflow, validateWorkflow, levelsOf, listDefects, saveDefects,
} from './lib/store.mjs';
import {
  TARGETS, APP_URL, onBroadcast, loadRuns, listRuns, getRun, createRun, stepAction, runAction,
  readLog, runFiles, runReport, appStatus, ensureApp, stopApp, claudeStatus, checkClaude, shutdown,
} from './lib/engine.mjs';

const PORT = Number(process.env.CONSOLE_PORT || 4300);
const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const ALLOWED_HOSTS = new Set([`localhost:${PORT}`, `127.0.0.1:${PORT}`]);

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.md': 'text/plain; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.ts': 'text/plain; charset=utf-8', '.yml': 'text/plain; charset=utf-8',
  '.yaml': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.webm': 'video/webm', '.zip': 'application/zip',
  '.jsonl': 'text/plain; charset=utf-8', '.log': 'text/plain; charset=utf-8',
};

// ---------- live updates (Server-Sent Events) ----------

const clients = new Set();
onBroadcast(msg => {
  const data = `data: ${JSON.stringify(msg)}\n\n`;
  for (const res of clients) res.write(data);
});

function events(req, res) {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
  res.write('retry: 2000\n\n');
  clients.add(res);
  const ping = setInterval(() => res.write(': ping\n\n'), 25_000);
  req.on('close', () => { clearInterval(ping); clients.delete(res); });
}

// ---------- helpers ----------

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  if (!/application\/json/.test(req.headers['content-type'] || '')) throw new HttpError(415, 'Send JSON.');
  let size = 0;
  const chunks = [];
  for await (const c of req) {
    size += c.length;
    if (size > 2_000_000) throw new HttpError(413, 'Request too large.');
    chunks.push(c);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); }
  catch { throw new HttpError(400, 'Bad JSON.'); }
}

function serveFile(res, abs, { download = false } = {}) {
  if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) throw new HttpError(404, 'File not found.');
  const type = MIME[path.extname(abs).toLowerCase()] || 'application/octet-stream';
  const headers = { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
  if (download) headers['Content-Disposition'] = `attachment; filename="${path.basename(abs)}"`;
  res.writeHead(200, headers);
  fs.createReadStream(abs).pipe(res);
}

// ---------- API ----------

async function api(req, res, url) {
  const m = (method, re) => req.method === method && url.pathname.match(re);
  let p;

  if ((p = m('GET', /^\/api\/meta$/))) {
    return json(res, 200, { targets: Object.fromEntries(Object.entries(TARGETS).map(([k, v]) => [k, v.label])), appUrl: APP_URL, root: ROOT });
  }

  // agents
  if ((p = m('GET', /^\/api\/agents$/))) return json(res, 200, listAgents());
  if ((p = m('POST', /^\/api\/agents$/))) return json(res, 201, saveAgent(await readBody(req), { create: true }));
  if ((p = m('PUT', /^\/api\/agents\/([\w-]+)$/))) {
    const body = await readBody(req);
    return json(res, 200, saveAgent({ ...body, name: p[1] }));
  }
  if ((p = m('DELETE', /^\/api\/agents\/([\w-]+)$/))) {
    const used = listWorkflows().flatMap(w => getWorkflow(w.id).steps.filter(s => s.agent === p[1]).map(s => `${w.name} → ${s.title}`));
    if (used.length) throw new HttpError(409, `This agent is used by: ${used.join('; ')}. Change those steps first.`);
    deleteAgent(p[1]);
    return json(res, 200, { ok: true });
  }

  // workflows
  if ((p = m('GET', /^\/api\/workflows$/))) return json(res, 200, listWorkflows());
  if ((p = m('GET', /^\/api\/workflows\/([\w-]+)$/))) {
    const wf = getWorkflow(p[1]);
    return json(res, 200, { ...wf, levels: levelsOf(wf.steps), errors: validateWorkflow(wf) });
  }
  if ((p = m('PUT', /^\/api\/workflows\/([\w-]+)$/))) return json(res, 200, saveWorkflow(p[1], await readBody(req)));
  if ((p = m('POST', /^\/api\/workflows$/))) {
    const body = await readBody(req);
    return json(res, 201, saveWorkflow(body.id, body.workflow, { create: true }));
  }
  if ((p = m('POST', /^\/api\/workflows\/validate$/))) {
    const wf = await readBody(req);
    return json(res, 200, { errors: validateWorkflow(wf), levels: levelsOf(wf.steps || []) });
  }

  // runs
  if ((p = m('GET', /^\/api\/runs$/))) return json(res, 200, listRuns());
  if ((p = m('POST', /^\/api\/runs$/))) return json(res, 201, createRun(await readBody(req)));
  if ((p = m('GET', /^\/api\/runs\/([\w-]+)$/))) return json(res, 200, getRun(p[1]));
  if ((p = m('GET', /^\/api\/runs\/([\w-]+)\/files$/))) return json(res, 200, runFiles(getRun(p[1])));
  if ((p = m('GET', /^\/api\/runs\/([\w-]+)\/report$/))) return json(res, 200, runReport(getRun(p[1])));
  if ((p = m('GET', /^\/api\/runs\/([\w-]+)\/log\/([\w-]+)$/))) return json(res, 200, readLog(getRun(p[1]), p[2]));
  if ((p = m('POST', /^\/api\/runs\/([\w-]+)\/steps\/([\w-]+)\/(approve|reject|retry|skip)$/))) {
    const run = getRun(p[1]);
    stepAction(run, p[2], p[3], await readBody(req));
    return json(res, 200, run);
  }
  if ((p = m('POST', /^\/api\/runs\/([\w-]+)\/(pause|resume|stop|live)$/))) {
    const run = getRun(p[1]);
    await readBody(req);
    runAction(run, p[2]);
    return json(res, 200, run);
  }

  // files (text preview)
  if ((p = m('GET', /^\/api\/file$/))) {
    const rel = url.searchParams.get('path');
    const abs = safePath(rel);
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) throw new HttpError(404, 'File not found.');
    const size = fs.statSync(abs).size;
    const LIMIT = 400_000;
    const fd = fs.openSync(abs, 'r');
    const buf = Buffer.alloc(Math.min(size, LIMIT));
    fs.readSync(fd, buf, 0, buf.length, 0);
    fs.closeSync(fd);
    return json(res, 200, { path: path.relative(ROOT, abs), size, truncated: size > LIMIT, content: buf.toString('utf8') });
  }

  // defects
  if ((p = m('GET', /^\/api\/defects$/))) return json(res, 200, listDefects());
  if ((p = m('PATCH', /^\/api\/defects\/([\w-]+)$/))) {
    const body = await readBody(req);
    const all = listDefects();
    const bug = all.find(d => d.id === p[1]);
    if (!bug) throw new HttpError(404, `No defect "${p[1]}".`);
    const STATUSES = ['Open', 'In progress', 'Fixed', 'Retest', 'Closed', 'Rejected'];
    if (body.status !== undefined) {
      if (!STATUSES.includes(body.status)) throw new HttpError(400, `Status must be one of: ${STATUSES.join(', ')}`);
      bug.status = body.status;
    }
    bug.updatedAt = new Date().toISOString();
    saveDefects(all);
    return json(res, 200, bug);
  }

  // app under test
  if ((p = m('GET', /^\/api\/app$/))) return json(res, 200, await appStatus());
  if ((p = m('POST', /^\/api\/app$/))) {
    const body = await readBody(req);
    const r = await ensureApp(body.target);
    return json(res, 200, { ...(await appStatus()), note: r.note });
  }
  if ((p = m('POST', /^\/api\/app\/stop$/))) { await readBody(req); await stopApp(); return json(res, 200, await appStatus()); }

  // Claude CLI
  if ((p = m('GET', /^\/api\/claude$/))) return json(res, 200, claudeStatus());
  if ((p = m('POST', /^\/api\/claude\/check$/))) { await readBody(req); return json(res, 200, await checkClaude()); }

  throw new HttpError(404, 'Unknown API route.');
}

// ---------- server ----------

const server = http.createServer(async (req, res) => {
  try {
    // Only this page may talk to the console: blocks other websites and DNS-rebinding tricks.
    if (!ALLOWED_HOSTS.has(req.headers.host || '')) throw new HttpError(403, 'Open the console at http://localhost:' + PORT);
    const origin = req.headers.origin;
    if (origin && ![...ALLOWED_HOSTS].some(h => origin === `http://${h}`)) throw new HttpError(403, 'Cross-site requests are not allowed.');

    const url = new URL(req.url, `http://${req.headers.host}`);
    if (url.pathname === '/api/events' && req.method === 'GET') return events(req, res);
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    if (url.pathname.startsWith('/raw/')) return serveFile(res, safePath(decodeURIComponent(url.pathname.slice(5))), { download: url.searchParams.has('download') });

    const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    const abs = path.resolve(PUBLIC_DIR, file);
    if (!abs.startsWith(PUBLIC_DIR + path.sep)) throw new HttpError(403, 'Not allowed.');
    return serveFile(res, abs);
  } catch (e) {
    const status = e.status || 500;
    if (status === 500) console.error(e);
    if (!res.headersSent) json(res, status, { error: e.message });
    else res.end();
  }
});

loadRuns();
server.on('error', err => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. The console is probably running already: open http://localhost:${PORT}`);
    console.error(`To run a second copy, pick another port: CONSOLE_PORT=4301 node console/server.mjs`);
    process.exit(1);
  }
  throw err;
});
server.listen(PORT, '127.0.0.1', () => {
  console.log(`QA Playbook Console → http://localhost:${PORT}`);
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => { shutdown(); process.exit(0); });
}
process.on('exit', shutdown);
