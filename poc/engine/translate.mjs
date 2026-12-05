// The AI drafts a plan from a written test case. Every line it writes is checked against the
// plan language; anything it gets wrong becomes an open question for a person.
// Usage: SHOPLAB_AI=ollama node engine/translate.mjs testcases/demowebshop.txt
import fs from 'node:fs';
import path from 'node:path';
import { aiEnabled, draftPlan, AI } from './ai.mjs';
import { GRAMMAR, parseStep } from './plan.mjs';
import { stamp, table } from './common.mjs';

const input = process.argv[2];
if (!input) throw new Error('Usage: node engine/translate.mjs <test case file>');
if (!aiEnabled()) throw new Error('The AI step is off. Run with SHOPLAB_AI=ollama.');

const name = path.basename(input, path.extname(input));
const testCase = fs.readFileSync(input, 'utf8');
const { text, ms } = await draftPlan({ testCase, grammar: GRAMMAR });

const lines = text.split('\n').map(l => l.trim()).filter(l => l.startsWith('- '));
const checked = lines.map(l => {
  const step = parseStep(l.slice(2));
  return { line: l.slice(2), ok: !!step, kind: step?.kind };
});
const valid = checked.filter(c => c.ok && c.kind !== 'question').length;
const questions = checked.filter(c => c.kind === 'question').length;
const invalid = checked.filter(c => !c.ok);

const draftFile = path.join('setup', `${name}.ai-draft.md`);
fs.writeFileSync(draftFile, [
  `# AI draft of ${input} (${AI.model}, ${(ms / 1000).toFixed(1)} s)`,
  '',
  'A person must review this draft before Setup uses it. Lines the plan language did not understand are marked "? NOT UNDERSTOOD".',
  '',
  `## T01 ${name}`,
  ...checked.map(c => (c.ok ? `- ${c.line}` : `- ? NOT UNDERSTOOD: ${c.line.replace(/^\?\s*/, '')}`)),
  '',
].join('\n'));

const runId = stamp();
const reportFile = path.join('reports', `translate-${name}-${runId}.md`);
fs.mkdirSync('reports', { recursive: true });
fs.writeFileSync(reportFile, [
  `# Translation report: ${input} (${runId})`,
  '',
  `Model: ${AI.model} (local) · Time: ${(ms / 1000).toFixed(1)} s · Draft: \`${draftFile}\``,
  '',
  `**${lines.length} lines drafted: ${valid} valid steps, ${questions} open questions, ${invalid.length} not understood.**`,
  '',
  table(['#', 'AI wrote', 'Plan language'], checked.map((c, i) => [i + 1, `\`${c.line}\``, c.ok ? (c.kind === 'question' ? '❓ open question' : `✅ ${c.kind}`) : '❌ not understood'])),
  '',
].join('\n'));

console.log(`Drafted ${lines.length} lines in ${(ms / 1000).toFixed(1)} s: ${valid} valid, ${questions} questions, ${invalid.length} not understood.`);
console.log(`Draft: ${draftFile}\nReport: ${reportFile}`);
