// The plan language: the step forms Setup understands, and the reader for plan files.
import fs from 'node:fs';

export const STEP_FORMS = [
  [/^open (\S+)$/, m => ({ kind: 'open', path: m[1] })],
  [/^fill "(.+?)" with "(.+)" if empty$/, m => ({ kind: 'fill', target: m[1], value: m[2], ifEmpty: true })],
  [/^fill "(.+?)" with "(.+)"$/, m => ({ kind: 'fill', target: m[1], value: m[2] })],
  [/^select "(.+?)" option "(.+)"$/, m => ({ kind: 'select', target: m[1], value: m[2] })],
  [/^click (?:(button|link) )?"(.+?)"(?: in "(.+?)")?( \(approved\))?$/, m => ({ kind: 'click', role: m[1], target: m[2], card: m[3], approved: !!m[4] })],
  [/^check "(.+?)"( \(approved\))?$/, m => ({ kind: 'check', target: m[1], approved: !!m[2] })],
  [/^expect "(.+)" is visible$/, m => ({ kind: 'expect-visible', target: m[1] })],
  [/^expect "(.+)" shows "(.+)"$/, m => ({ kind: 'expect-text', target: m[1], value: m[2] })],
  [/^expect page contains "(.+)"$/, m => ({ kind: 'expect-page', value: m[1] })],
  [/^\? (.+)$/, m => ({ kind: 'question', text: m[1] })], // open question: needs a person, skipped
];

// The same forms in words, for people and for the AI's translation prompt.
export const GRAMMAR = [
  '- open <full URL or /path>',
  '- fill "<field name>" with "<value>"',
  '- fill "<field name>" with "<value>" if empty',
  '- select "<dropdown name>" option "<option text>"',
  '- click "<button or link name>"   (or: click button "<name>", click link "<name>")',
  '- click "<name>" in "<product or section name>"',
  '- check "<checkbox or radio button name>"',
  '- expect "<text or element name>" is visible',
  '- expect "<element name>" shows "<exact text>"',
  '- expect page contains "<text>"',
  '- ? <a line that is unclear or needs a person>',
].join('\n');

export function parseStep(text) {
  const form = STEP_FORMS.find(([re]) => re.test(text));
  return form ? { line: text, ...form[1](text.match(form[0])) } : null;
}

export function readPlan(file) {
  const journeys = [];
  let data = null;
  for (const raw of fs.readFileSync(file, 'utf8').split('\n')) {
    const line = raw.trim();
    const dataLine = line.match(/^data: (\S+)$/);
    if (dataLine) { data = dataLine[1]; continue; }
    const head = line.match(/^## ([A-Z]\d+) (.+)$/);
    if (head) { journeys.push({ id: head[1], title: `${head[1]} ${head[2]}`, steps: [] }); continue; }
    if (!line.startsWith('- ') || !journeys.length) continue;
    const text = line.slice(2).replace(/\s+<!--.*-->$/, '');
    const step = parseStep(text);
    if (!step) throw new Error(`Plan line not understood: "${text}"`);
    journeys.at(-1).steps.push(step);
  }
  return { journeys, data };
}
