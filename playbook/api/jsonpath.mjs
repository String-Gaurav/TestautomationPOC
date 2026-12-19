// A small JSONPath reader, shared by the API tests (playbook/api/fixtures.ts) and the tools.
// It supports what API checks need, nothing more:
//
//   $                     the whole reply
//   $.total  $['total']   a field
//   $.items[0]  [-1]      an item by position (-1 = last)
//   $.items[*].sku        every item
//   $.items[?(@.sku=='TR2')].quantity     items whose field equals a value (also !=, <, >, <=, >=)
//   $.items.length        how many items a list has
//
// query(data, path)  → every match (an empty list when nothing matches)
// valueAt(data, path) → the one match; throws a clear error when there is none, or more than one

export function parse(path) {
  const p = String(path).trim();
  if (!p.startsWith('$')) throw new Error(`JSONPath must start with $: ${path}`);
  const tokens = [];
  let i = 1;
  while (i < p.length) {
    if (p[i] === '.') {
      const m = p.slice(i + 1).match(/^[A-Za-z_$][\w$-]*/);
      if (!m) throw new Error(`Bad JSONPath near "${p.slice(i)}": ${path}`);
      tokens.push(m[0] === 'length' ? { length: true } : { key: m[0] });
      i += 1 + m[0].length;
    } else if (p[i] === '[') {
      const rest = p.slice(i);
      let m;
      if ((m = rest.match(/^\[\*\]/))) tokens.push({ all: true });
      else if ((m = rest.match(/^\[(-?\d+)\]/))) tokens.push({ index: Number(m[1]) });
      else if ((m = rest.match(/^\[\s*'([^']*)'\s*\]/) || rest.match(/^\[\s*"([^"]*)"\s*\]/))) tokens.push({ key: m[1] });
      else if ((m = rest.match(/^\[\?\(\s*@\.([\w$-]+)\s*(==|!=|<=|>=|<|>)\s*('([^']*)'|"([^"]*)"|-?\d+(?:\.\d+)?|true|false|null)\s*\)\]/))) {
        const raw = m[3];
        const value = m[4] !== undefined ? m[4] : m[5] !== undefined ? m[5] : JSON.parse(raw);
        tokens.push({ filter: { field: m[1], op: m[2], value } });
      } else throw new Error(`Bad JSONPath near "${rest}": ${path}`);
      i += m[0].length;
    } else throw new Error(`Bad JSONPath near "${p.slice(i)}": ${path}`);
  }
  return tokens;
}

const OPS = {
  '==': (a, b) => a === b, '!=': (a, b) => a !== b,
  '<': (a, b) => a < b, '>': (a, b) => a > b, '<=': (a, b) => a <= b, '>=': (a, b) => a >= b,
};

export function query(data, path) {
  let nodes = [data];
  for (const t of parse(path)) {
    const next = [];
    for (const n of nodes) {
      if (n == null || typeof n !== 'object') continue;
      if (t.key !== undefined) { if (Object.prototype.hasOwnProperty.call(n, t.key)) next.push(n[t.key]); }
      else if (t.length) { if (Array.isArray(n)) next.push(n.length); else if (Object.prototype.hasOwnProperty.call(n, 'length')) next.push(n.length); }
      else if (t.index !== undefined) { if (Array.isArray(n)) { const i = t.index < 0 ? n.length + t.index : t.index; if (i >= 0 && i < n.length) next.push(n[i]); } }
      else if (t.all) next.push(...(Array.isArray(n) ? n : Object.values(n)));
      else if (t.filter) {
        const items = Array.isArray(n) ? n : Object.values(n);
        next.push(...items.filter(x => x && typeof x === 'object' && OPS[t.filter.op](x[t.filter.field], t.filter.value)));
      }
    }
    nodes = next;
  }
  return nodes;
}

const preview = data => {
  const s = JSON.stringify(data);
  return s && s.length > 600 ? `${s.slice(0, 600)}…` : s;
};

export function valueAt(data, path) {
  const found = query(data, path);
  if (found.length === 1) return found[0];
  if (!found.length) throw new Error(`JSONPath ${path} found nothing in the reply.\nReply: ${preview(data)}`);
  throw new Error(`JSONPath ${path} found ${found.length} values, expected 1. Use [0] or a filter such as [?(@.sku=='TR2')].\nReply: ${preview(data)}`);
}
