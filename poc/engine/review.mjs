// The person's step. List fixes, then approve or reject them.
//   npm run review
//   npm run review -- approve F1 F2      (or: approve all — every candidate whose pass 2 passed)
//   npm run review -- reject F3
import { loadFixes, saveFixes } from './store.mjs';
import { table } from './common.mjs';

const [command, ...ids] = process.argv.slice(2);
const store = loadFixes();

if (command === 'approve' || command === 'reject') {
  const targets = ids[0] === 'all'
    ? store.fixes.filter(f => f.status === 'candidate' && f.pass2 === 'passed')
    : store.fixes.filter(f => ids.includes(f.id));
  if (!targets.length) { console.log('No matching fixes.'); process.exit(1); }
  for (const f of targets) {
    if (command === 'approve' && f.status === 'risky') console.log(`⚠️  ${f.id} is a dangerous action. Approving it because you named it explicitly.`);
    f.status = command === 'approve' ? 'approved' : 'rejected';
    f.reviewed = new Date().toISOString();
    console.log(`${f.id}: ${f.status}`);
  }
  saveFixes(store);
} else {
  if (!store.fixes.length) { console.log('No fixes yet. Run `npm run maintain` first.'); process.exit(0); }
  console.log(table(['Fix', 'Status', 'Page', 'Old locator', 'New locator', 'Score', 'Pass 2', 'Tests'],
    store.fixes.map(f => [f.id, f.status, f.page, f.key, f.code.replace(/^page\./, ''), f.score, f.pass2 ?? '—', f.tests.join(', ')])));
}
