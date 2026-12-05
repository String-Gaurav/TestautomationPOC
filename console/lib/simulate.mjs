// Simulate mode: no agent runs. Each step logs a few lines and writes clearly marked sample files,
// so you can try the workflow, approvals and send-backs without using Claude.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './store.mjs';

const BANNER = '> **Simulated output.** No agent ran. This is fixed sample content: it does not follow your story or your feedback.\n\n';

export const SIM_LINES = {
  'qa-lead': ['→ Read story.md', '→ Read poc/shoplab/seed.mjs', 'Found the acceptance criteria and the pages involved.', '→ Write plan.md'],
  'test-case-writer': ['→ Read plan.md', 'Drafting positive, negative and edge cases…', '→ Write test-cases.json', '→ Write test-cases.md'],
  'locator-scout': ['→ Bash node playbook/tools/scan.mjs /login', '→ Bash node playbook/tools/scan.mjs /cart --setup …/cart-with-items.mjs', 'Picked role-based locators; each matches exactly 1 element.', '→ Bash node playbook/tools/verify-locators.mjs', '→ Write locator-report.md'],
  'script-writer': ['→ Read test-cases.json', '→ Read playbook/locators/*.json', '→ Write playbook/pages/CartPage.ts', '→ Write playbook/tests/<story>/cart.spec.ts', '→ Bash node playbook/tools/run-tests.mjs --tests=<story> --list', '→ Write scripts-report.md'],
  'code-reviewer': ['→ Read playbook/tests/<story>/cart.spec.ts', 'Checking traceability, assertions, locators and waits…', '→ Bash node playbook/tools/run-tests.mjs --tests=<story>', '→ Write review.md'],
  'pipeline-runner': ['→ Read .github/workflows/playbook.yml (exists, unchanged)', '→ Bash node playbook/tools/run-tests.mjs --tests=<story>', 'Collecting results, screenshots and traces…', '→ Bash node playbook/tools/github-run.mjs --story=<story> … (simulated: nothing pushed)', '→ Write results/summary.md'],
  'defect-triager': ['→ Read results/results.json', 'Rerunning failed tests once to rule out flakiness…', 'Classifying failures…', '→ Write triage.md', '→ Write defects-draft.json'],
};

function bugsFor(targetEnv) {
  const on = new Set((targetEnv.SHOPLAB_SWITCHES || '').split(',').filter(Boolean));
  if (targetEnv.SHOPLAB_RELEASE === 'v2') on.add('B01');
  if (targetEnv.SHOPLAB_RELEASE === 'v4') on.add('CX9');
  return on;
}

const CASES = [
  { id: 'TC-001', criterion: 'AC-1', title: 'Adding a product shows it in the cart', type: 'positive', priority: 'High',
    preconditions: ['Logged in as shopper'], data: { user: 'shopper', product: 'Trail Runner 2' },
    steps: ['Open Products', 'Click Add to cart on Trail Runner 2', 'Open Cart'],
    expected: ['Cart shows Trail Runner 2 with quantity 1', 'Cart badge shows 1'], pages: ['/products', '/cart'] },
  { id: 'TC-002', criterion: 'AC-2', title: 'Cart total includes 19% VAT', type: 'positive', priority: 'High',
    preconditions: ['Cart holds 2 × Trail Runner 2 (€50.00 each)'], data: { cart: 'demo' },
    steps: ['Open Cart with the demo cart'],
    expected: ['Subtotal €100.00', 'VAT 19% €19.00', 'Total €119.00'], pages: ['/cart'] },
  { id: 'TC-003', criterion: 'AC-3', title: 'Wrong password shows an error', type: 'negative', priority: 'Medium',
    preconditions: ['Logged out'], data: { user: 'shopper', password: 'wrong-password' },
    steps: ['Open Login', 'Enter shopper email and a wrong password', 'Click Log in'],
    expected: ['An error message is shown', 'User stays on Login'], pages: ['/login'] },
];

function write(rel, content) {
  const abs = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content);
}

/** Writes sample files for the step's outputs inside the run folder. Returns the step summary. */
export function simulateOutputs({ run, def, attempt, runDir, targetEnv, targetLabel, outputPath }) {
  const bugs = bugsFor(targetEnv);
  const story = fs.existsSync(path.join(ROOT, runDir, 'story.md')) ? fs.readFileSync(path.join(ROOT, runDir, 'story.md'), 'utf8') : '';
  const written = [];
  const feedback = feedbackFor(run, def);
  let summary = `Simulated ${def.agent}: wrote sample outputs.`;

  for (const out of def.outputs || []) {
    const rel = outputPath(out);
    if (!rel.startsWith(runDir + '/')) continue; // never touch shared folders in simulate mode
    const name = rel.slice(runDir.length + 1);
    if (name.endsWith('/')) { fs.mkdirSync(path.join(ROOT, rel), { recursive: true }); continue; }
    let content;
    switch (name) {
      case 'plan.md':
        content = `# Test plan: ${run.id}\n\n${BANNER}## Story\n\n${story.replace(/^# .*\n+/, '').trim()}\n\n## Acceptance criteria\n\n- AC-1: Adding a product puts it in the cart and updates the badge.\n- AC-2: The cart total includes 19% VAT. (derived)\n- AC-3: A wrong password shows an error and keeps the user on Login. (derived)\n\n## Pages and flows\n\n- Login → Products → Cart\n\n## Test data\n\n- User \`shopper\` from poc/shoplab/seed.mjs\n- Products Trail Runner 2 (€50.00)\n\n## Risks\n\n- VAT rounding on totals\n- Cart state lives in localStorage\n\n## Open questions\n\n- Should the cart keep items after logout?\n`;
        summary = 'Simulated plan: 3 acceptance criteria (2 derived), 1 flow, 1 open question.';
        break;
      case 'test-cases.json':
        content = JSON.stringify(CASES, null, 2) + '\n';
        summary = 'Simulated test cases: 3 cases (2 positive, 1 negative), one per acceptance criterion.';
        break;
      case 'test-cases.md':
        content = `# Test cases: ${run.id}\n\n${BANNER}| ID | AC | Type | Title | Steps | Expected |\n|---|---|---|---|---|---|\n` +
          CASES.map(c => `| ${c.id} | ${c.criterion} | ${c.type} | ${c.title} | ${c.steps.join('; ')} | ${c.expected.join('; ')} |`).join('\n') + '\n';
        break;
      case 'locator-report.md':
        content = `# Locator report: ${run.id}\n\n${BANNER}| Page | Element | Primary | Matches |\n|---|---|---|---|\n| LoginPage | emailInput | getByLabel('Email', { exact: true }) | 1 |\n| LoginPage | submitButton | getByRole('button', { name: 'Log in', exact: true }) | 1 |\n| CartPage | total | getByLabel('Order total') | 1 |\n\nverify-locators: all OK.\n`;
        summary = 'Simulated locators: 3 pages scanned, 9 elements saved, all match exactly 1 element.';
        break;
      case 'scripts-report.md':
        content = `# Scripts report: ${run.id}\n\n${BANNER}| Test case | Spec | Test |\n|---|---|---|\n` +
          CASES.map(c => `| ${c.id} | tests/${run.id}/cart.spec.ts | ${c.id} ${c.title} |`).join('\n') + '\n' +
          (attempt > 1 ? '\nFixed the review findings: replaced the fixed wait with a web-first assertion.\n' : '');
        summary = attempt > 1 ? 'Simulated scripts (fix round): fixed both review findings.' : 'Simulated scripts: 3 tests in 2 specs, 2 page objects.';
        break;
      case 'review.md':
        if (attempt === 1) {
          content = `VERDICT: CHANGES_NEEDED\n\n# Review: ${run.id}\n\n${BANNER}| File | Problem | Fix |\n|---|---|---|\n| tests/${run.id}/cart.spec.ts:18 | Uses waitForTimeout(2000) | Replace with await expect(cart.total).toHaveText(...) |\n| tests/${run.id}/cart.spec.ts:31 | TC-003 doesn't check the user stays on Login | Add await expect(page).toHaveURL(/login/) |\n`;
          summary = 'Simulated review: CHANGES_NEEDED (2 findings). The console will send it back to the script writer automatically.';
        } else {
          content = `VERDICT: PASS\n\n# Review: ${run.id}\n\n${BANNER}All checklist items pass. Run: 3 tests, ${bugs.size ? 'some fail on purpose-built bugs (see suspected bugs)' : 'all passed'}.\n` +
            (bugs.has('B01') ? '\n## Suspected bugs\n\n- TC-002: total shows €116.00 instead of €119.00.\n' : '');
          summary = 'Simulated review: PASS.';
        }
        break;
      case 'results/summary.md': {
        const fails = [];
        if (bugs.has('B01')) fails.push('TC-002 Cart total includes 19% VAT: expected "€119.00", got "€116.00"');
        if (bugs.has('CX9')) fails.push('TC-003 Wrong password shows an error: error message not visible');
        content = `# Results: ${run.id}\n\n${BANNER}App: ${targetLabel}\n\nPassed ${3 - fails.length} · Failed ${fails.length} · Skipped 0\n\n` +
          (fails.length ? '## Failures\n\n' + fails.map(f => `- ${f}`).join('\n') + '\n' : 'All tests passed.\n');
        summary = `Simulated pipeline run on ${targetLabel}: ${3 - fails.length} passed, ${fails.length} failed.`;
        break;
      }
      case 'results/github/summary.md': {
        const failed = (bugs.has('B01') ? 1 : 0) + (bugs.has('CX9') ? 1 : 0);
        content = `# GitHub Actions run: ${run.id} on ${targetLabel}\n\n${BANNER}Nothing was pushed and GitHub didn't run. In Live mode, step 6 runs \`node playbook/tools/github-run.mjs\`, which puts this run's link and results here.\n\n- Result: **${failed ? 'failure' : 'success'}** (${3 - failed} passed, ${failed} failed)\n- Same results as the local run.\n`;
        break;
      }
      case 'triage.md':
        content = `# Triage: ${run.id}\n\n${BANNER}| Test | Class | Reason | Next |\n|---|---|---|---|\n` +
          (bugs.has('B01') ? '| TC-002 | Product bug | VAT computed at 16% | Defect |\n' : '') +
          (bugs.has('CX9') ? '| TC-003 | Product bug | No error after wrong password | Defect |\n' : '') +
          (!bugs.size ? '| — | — | No failures | — |\n' : '');
        break;
      case 'defects-draft.json': {
        const drafts = [];
        if (bugs.has('B01')) drafts.push({ title: 'Cart total uses 16% VAT instead of 19%', severity: 'Major', priority: 'High', component: 'Cart', story: run.id, testCase: 'TC-002', release: targetLabel,
          steps: ['Log in as shopper', 'Open the cart with 2 × Trail Runner 2'], expected: 'Total €119.00 (subtotal €100.00 + 19% VAT €19.00)', actual: 'Total €116.00', evidence: [], labels: ['playbook', 'simulated'], simulated: true });
        if (bugs.has('CX9')) drafts.push({ title: 'Wrong password shows no error message', severity: 'Major', priority: 'Medium', component: 'Login', story: run.id, testCase: 'TC-003', release: targetLabel,
          steps: ['Open Login', 'Enter shopper@shoplab.test and a wrong password', 'Click Log in'], expected: 'An error message is shown', actual: 'Nothing happens; no message', evidence: [], labels: ['playbook', 'simulated'], simulated: true });
        content = JSON.stringify(drafts, null, 2) + '\n';
        summary = `Simulated triage: ${drafts.length} product bug(s) drafted. Approve to publish them to the defect tracker.`;
        break;
      }
      default:
        content = name.endsWith('.json') ? '{ "simulated": true }\n' : `# ${name}\n\n${BANNER}`;
    }
    if (feedback.length && name.endsWith('.md')) content += feedbackNote(feedback);
    write(rel, content);
    written.push(name);
  }
  if (feedback.length) summary += `\nYour feedback reached this step (${feedback.length}), but Simulate can't act on it: the sample is the same as before. Click "Redo in Live" to have Claude do it.`;
  return summary + (written.length ? `\nFiles: ${written.join(', ')}` : '');
}

// Feedback for this step: sent to it, or written while looking at it and sent to an earlier step.
function feedbackFor(run, def) {
  const own = (run.state[def.id]?.feedback || []).filter(f => !f.auto);
  const raised = run.steps.filter(s => s.id !== def.id).flatMap(s => (run.state[s.id]?.feedback || []).filter(f => f.from === def.id && !f.auto));
  return [...own, ...raised].map(f => f.text);
}

const feedbackNote = list => `\n## Your feedback\n\n> **Not acted on.** In Simulate no agent reads feedback, so this sample didn't change. Click **Redo in Live** at the top of the run and Claude will act on it.\n\n${list.map(t => `- ${t.replace(/\n+/g, ' ')}`).join('\n')}\n`;
