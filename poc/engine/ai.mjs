// The optional AI step. It only ever *suggests*: it picks one element from a numbered list (or none),
// or drafts plan lines. Our program checks every answer. Every question and answer goes to ai-log.jsonl.
//   SHOPLAB_AI=ollama            turn it on (default: off)
//   SHOPLAB_AI_MODEL=qwen3.5:9b  which local model
//   SHOPLAB_AI_URL=http://localhost:11434
import fs from 'node:fs';
import path from 'node:path';
import { STATE_DIR } from './store.mjs';

export const AI = {
  provider: process.env.SHOPLAB_AI || 'off',
  model: process.env.SHOPLAB_AI_MODEL || 'qwen3.5:9b',
  url: process.env.SHOPLAB_AI_URL || 'http://localhost:11434',
};
export const aiEnabled = () => AI.provider === 'ollama';

async function chat(system, user) {
  const started = Date.now();
  const res = await fetch(`${AI.url}/api/chat`, {
    method: 'POST',
    body: JSON.stringify({
      model: AI.model, stream: false, think: false, options: { temperature: 0 },
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
    }),
    signal: AbortSignal.timeout(120_000),
  });
  const body = await res.json();
  if (body.error) throw new Error(body.error);
  return { text: body.message.content, ms: Date.now() - started };
}

function log(entry) {
  fs.mkdirSync(STATE_DIR, { recursive: true });
  fs.appendFileSync(path.join(STATE_DIR, 'ai-log.jsonl'), `${JSON.stringify({ at: new Date().toISOString(), model: AI.model, ...entry })}\n`);
}

const firstJson = text => {
  const m = text.match(/\{[\s\S]*\}/);
  // Models sometimes put a raw line break inside a string; JSON does not allow that, spaces are fine.
  try { return m ? JSON.parse(m[0].replace(/[\r\n]+/g, ' ')) : null; } catch { return null; }
};

// One line per element, with what our scan knows about where it is.
export function describe(f, i) {
  const where = [
    f.card && `inside the item "${f.card}"`,
    !f.card && f.container && `in the ${f.container.split(':')[0]} "${f.container.split(':').slice(1).join(':')}"`,
    f.nearText && `next to the text "${f.nearText.slice(0, 60)}"`,
  ].filter(Boolean).join(', ');
  const attrs = [f.id && `id ${f.id}`, f.testid && `test-id ${f.testid}`, f.attrs?.type && `type ${f.attrs.type}`,
    f.attrs?.href && `goes to ${f.attrs.href}`, f.classes?.some(c => /danger/.test(c)) && 'styled as dangerous'].filter(Boolean).join(', ');
  return `${i}. ${f.role} "${f.name || '(no name)'}"${where ? `, ${where}` : ''}${attrs ? ` (${attrs})` : ''}`;
}

const CHOOSE_SYSTEM = 'You help a web test tool find the element a test step means. Choose exactly one element from the numbered list, '
  + 'or 0 if none of them fits. Use "high" confidence only when you are sure; if two could fit, or none fits well, use "low". '
  + 'Never invent elements. Reply with only JSON like {"choice": 1, "confidence": "high", "reason": "one sentence"}.';

export async function chooseElement({ purpose, context, task, candidates }) {
  const list = candidates.map((c, i) => describe(c, i + 1)).join('\n');
  const user = `${context}\n${task}\nElements on the page:\n${list}\nWhich element is meant?`;
  try {
    const { text, ms } = await chat(CHOOSE_SYSTEM, user);
    const j = firstJson(text);
    const valid = j && Number.isInteger(j.choice) && j.choice >= 0 && j.choice <= candidates.length && ['high', 'low'].includes(j.confidence);
    const out = valid
      ? { choice: j.choice, confidence: j.confidence, reason: String(j.reason || '').slice(0, 300), ms }
      : { choice: 0, confidence: 'low', reason: `unusable answer: ${text.slice(0, 120)}`, ms, invalid: true };
    log({ purpose, prompt: user, answer: text, parsed: out });
    return out;
  } catch (e) {
    log({ purpose, prompt: user, error: e.message });
    return { choice: 0, confidence: 'low', reason: `AI not reachable (${e.message})`, ms: 0, invalid: true };
  }
}

export async function draftPlan({ testCase, grammar }) {
  const system = 'You turn a manual web test case into plan lines for a test tool. Use ONLY these step forms, one per line, each starting with "- ":\n'
    + `${grammar}\nRules: keep the order of the test case; quote the visible name of the field or button; use values given in the test case; `
    + 'when the test case gives no value, invent a plain sample value; when a line is unclear or could be dangerous, write it as "- ? <the original text>". '
    + 'Reply with only the plan lines.';
  const { text, ms } = await chat(system, testCase);
  log({ purpose: 'translate', prompt: testCase, answer: text });
  return { text, ms };
}
