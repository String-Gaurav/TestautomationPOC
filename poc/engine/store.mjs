// Element memory and the fixes file. Only the main process (setup, baseline, maintain, review)
// writes these files; test workers only read fixes.json.
import fs from 'node:fs';
import path from 'node:path';

// One state folder per app under test (SHOPLAB_STATE), so element memories never mix.
export const STATE_DIR = process.env.SHOPLAB_STATE || '.shoplab';
const MEMORY = path.join(STATE_DIR, 'memory.json');
export const FIXES = path.join(STATE_DIR, 'fixes.json');

const read = (file, fallback) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; } };
const write = (file, data) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(data, null, 2)); };

export const memKey = (page, key) => `${page} :: ${key}`;
export const loadMemory = () => read(MEMORY, { entries: {} });
export const saveMemory = m => write(MEMORY, m);
export const loadFixes = () => read(FIXES, { next: 1, fixes: [] });
export const saveFixes = f => write(FIXES, f);
export const readJson = read;
export const writeJson = write;

// Fields compared between runs. A field that differs between runs of the same build is "volatile":
// the matcher ignores it later.
const FIELDS = ['name', 'text', 'id', 'classes', 'testid', 'attrs', 'label', 'card', 'container', 'prev', 'next', 'parent', 'path'];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function diffFp(a, b) {
  return FIELDS.filter(f => !same(a?.[f], b?.[f]));
}

// Record fingerprints from passing runs. Several records of one key from one build reveal volatile fields.
export function remember(memory, records, source) {
  const grouped = new Map();
  for (const r of records) {
    const k = memKey(r.page, r.key);
    if (!grouped.has(k)) grouped.set(k, []);
    grouped.get(k).push(r.fp);
  }
  const changes = [];
  for (const [k, fps] of grouped) {
    const volatile = new Set();
    for (const fp of fps.slice(1)) diffFp(fps[0], fp).forEach(f => volatile.add(f));
    const prev = memory.entries[k];
    const latest = fps[fps.length - 1];
    if (prev) {
      const changed = diffFp(prev.fp, latest).filter(f => !(prev.volatile || []).includes(f) && !volatile.has(f));
      if (changed.length) changes.push({ key: k, changed, before: prev.fp, after: latest });
    }
    memory.entries[k] = {
      fp: latest,
      volatile: [...new Set([...(prev?.volatile || []), ...volatile])],
      seen: (prev?.seen || 0) + fps.length,
      updated: new Date().toISOString(),
      source,
    };
  }
  return changes;
}
