// Our matcher (no AI). Compares the remembered fingerprint with every element on the failed page
// and decides: heal, abstain, or "risky" (a match, but a dangerous action: propose only).
// Weights follow Similo++ (name 45%, role 19%, attributes 18%, context 16%, path 3%).

const WEIGHTS = { name: 0.45, role: 0.19, attrs: 0.18, context: 0.16, path: 0.03 };
export const MIN_SCORE = 0.6;
export const MIN_MARGIN = 0.15;
const DANGER = /\b(pay|delete|remove|empty|clear|purchase|place order|buy|close account)\b/i;

const norm = s => (s || '').toLowerCase().replace(/[^a-z0-9€]+/g, '');

function lev(a, b) {
  if (a === b) return 0;
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return row[b.length];
}
const levRatio = (a, b) => (!a && !b ? 1 : 1 - lev(a, b) / Math.max(a.length, b.length));
const jaccard = (a, b) => {
  const A = new Set(a), B = new Set(b);
  if (!A.size && !B.size) return 1;
  return [...A].filter(x => B.has(x)).length / new Set([...A, ...B]).size;
};
export const textSim = (a, b) => {
  const tokens = s => (s || '').toLowerCase().split(/\W+/).filter(Boolean);
  return Math.max(levRatio(norm(a), norm(b)), jaccard(tokens(a), tokens(b)));
};
const attrSim = (a, b) => (a === b ? 1 : b ? 0.5 * levRatio(a, b) : 0);

export function isRisky(fp) {
  return DANGER.test(fp.name || '') || (fp.classes || []).some(c => /danger/.test(c));
}

export function similarity(old, cand, volatile = new Set()) {
  return score(old, cand, volatile);
}

function score(old, cand, volatile) {
  const skip = f => volatile.has(f);
  const parts = {};
  parts.name = skip('name') ? 1 : textSim(old.name, cand.name);
  parts.role = old.role === cand.role ? 1 : 0;

  const attrScores = [];
  if (old.id && !skip('id')) attrScores.push(attrSim(old.id, cand.id));
  if (old.testid && !skip('testid')) attrScores.push(attrSim(old.testid, cand.testid));
  if (old.classes?.length && !skip('classes')) attrScores.push(jaccard(old.classes, cand.classes));
  for (const k of ['name', 'type', 'placeholder', 'href']) if (old.attrs?.[k]) attrScores.push(attrSim(old.attrs[k], cand.attrs?.[k] || ''));
  if (old.label) attrScores.push(textSim(old.label, cand.label));
  parts.attrs = attrScores.length ? attrScores.reduce((a, b) => a + b, 0) / attrScores.length : 1;

  const neighbours = (textSim(old.prev, cand.prev) + textSim(old.next, cand.next) + (old.parent === cand.parent ? 1 : 0)) / 3;
  parts.context = old.card ? 0.7 * (old.card === cand.card ? 1 : 0) + 0.3 * neighbours : neighbours;
  parts.path = levRatio(old.path || '', cand.path || '');

  const total = Object.entries(WEIGHTS).reduce((sum, [k, w]) => sum + w * parts[k], 0);
  return { total: Math.round(total * 1000) / 1000, parts };
}

export function match(old, candidates, { volatile = [] } = {}) {
  const vol = new Set(volatile);
  let pool = candidates.filter(c => c.visible);
  const rules = [];

  // A same-named element with another role points to a role change: that is for the AI step or a person.
  const renamedRole = candidates.find(c => c.visible && c.role !== old.role && textSim(old.name, c.name) >= 0.9);
  const roleHint = renamedRole ? `; "${renamedRole.name}" is now a ${renamedRole.role} (was a ${old.role}): needs the AI step or a person` : '';

  pool = pool.filter(c => c.role === old.role);
  rules.push(`same role (${old.role}): ${pool.length} candidate(s)`);
  if (!pool.length) return { kind: 'abstain', reason: `no visible ${old.role} on the page any more${roleHint}`, rules, ranked: [] };

  // Danger must match: a dangerous step only maps to a dangerous element, a safe step never does.
  const oldRisky = isRisky(old);
  const sameDanger = pool.filter(c => isRisky(c) === oldRisky);
  if (sameDanger.length !== pool.length) rules.push(`${oldRisky ? 'dangerous step: only dangerous candidates' : 'safe step: dangerous candidates removed'}: ${sameDanger.length} left`);
  pool = sameDanger;
  if (!pool.length) return { kind: 'abstain', reason: `no ${oldRisky ? 'dangerous' : 'safe'} ${old.role} left to match`, rules, ranked: [] };

  // Repeated items and boxes: stay in the same card, and in the same dialog, row or form if it still exists.
  for (const [field, label] of [['card', 'card'], ['container', 'box']]) {
    if (!old[field]) continue;
    const same = pool.filter(c => c[field] === old[field]);
    if (same.length) {
      pool = same;
      rules.push(`same ${label} "${old[field]}": ${pool.length} candidate(s)`);
    }
  }

  const ranked = pool
    .map(c => ({ candidate: c, ...score(old, c, vol) }))
    .sort((a, b) => b.total - a.total);
  const best = ranked[0];
  const margin = Math.round((ranked[1] ? best.total - ranked[1].total : best.total) * 1000) / 1000;
  const top = ranked.slice(0, 3).map(r => ({ name: r.candidate.name, total: r.total, parts: r.parts, _gt: r.candidate._gt }));

  if (best.total < MIN_SCORE) return { kind: 'abstain', reason: `best match too weak (${best.total} < ${MIN_SCORE})${roleHint}`, rules, ranked: top };
  if (margin < MIN_MARGIN) return { kind: 'abstain', reason: `two candidates too close (margin ${margin} < ${MIN_MARGIN})`, rules, ranked: top };

  const decision = { candidate: best.candidate, score: best.total, margin, rules, ranked: top };
  if (isRisky(old) || isRisky(best.candidate)) {
    return { ...decision, kind: 'risky', reason: `dangerous action ("${old.name}" → "${best.candidate.name}"): propose only, never apply automatically` };
  }
  return { ...decision, kind: 'heal', reason: `clear match (score ${best.total}, margin ${margin})` };
}
