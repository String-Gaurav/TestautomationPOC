// Runs in Playwright's main process. Collects each test's step fingerprints and failure evidence
// and writes one JSON file per pass. It never changes tests or fixes.
import fs from 'node:fs';
import path from 'node:path';

const stripAnsi = s => (s || '').replace(/\u001b\[[0-9;]*m/g, '');

export default class ShopLabReporter {
  constructor() {
    this.tests = [];
    this.dir = process.env.SHOPLAB_RUN_DIR;
    this.pass = process.env.SHOPLAB_PASS || 'run';
  }

  onTestEnd(test, result) {
    const json = name => result.attachments
      .filter(a => a.name === name && a.body)
      .map(a => JSON.parse(a.body.toString()));
    let shot = null;
    const png = result.attachments.find(a => a.name === 'shoplab-shot' && a.body);
    if (png && this.dir) {
      shot = path.join(this.dir, 'shots', `${this.pass}-${test.id}-${test.repeatEachIndex}.png`);
      fs.mkdirSync(path.dirname(shot), { recursive: true });
      fs.writeFileSync(shot, png.body);
    }
    this.tests.push({
      title: test.title,
      file: path.relative(process.cwd(), test.location.file),
      repeat: test.repeatEachIndex,
      status: result.status,
      error: stripAnsi(result.error?.message).split('\n')[0] || null,
      steps: json('shoplab-steps').flat(),
      evidence: json('shoplab-evidence'),
      redirects: json('shoplab-redirects').flat(),
      shot,
    });
  }

  onEnd(result) {
    if (!this.dir) return;
    fs.mkdirSync(this.dir, { recursive: true });
    fs.writeFileSync(path.join(this.dir, `${this.pass}.json`), JSON.stringify({ status: result.status, tests: this.tests }, null, 2));
  }

  printsToStdio() {
    return false;
  }
}
