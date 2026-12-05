// Helpers shared by the setup, baseline and maintain commands.
import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import { readJson } from './store.mjs';

export const PORT = Number(process.env.SHOPLAB_PORT || 4100);
export const BASE = `http://localhost:${PORT}`;

export const stamp = () => new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);

// Runs Playwright and returns what our reporter collected for this pass.
export function runPlaywright({ release, pass, runDir, overlay = 'approved', args = [], config = null }) {
  const env = { ...process.env, SHOPLAB_RELEASE: release, SHOPLAB_PASS: pass, SHOPLAB_RUN_DIR: runDir, SHOPLAB_OVERLAY: overlay };
  const configArgs = config ? ['--config', config] : [];
  console.log(`\n▶ ${pass}: playwright test ${[...configArgs, ...args].join(' ')} (release ${release}, fixes applied: ${overlay})`);
  const res = spawnSync('npx', ['playwright', 'test', ...configArgs, ...args], { env, stdio: 'inherit' });
  const out = readJson(path.join(runDir, `${pass}.json`), null);
  if (!out) throw new Error(`Playwright did not produce results for ${pass} (exit code ${res.status})`);
  return out;
}

export async function startShop(release) {
  const child = spawn('node', ['shoplab/server.mjs'], { env: { ...process.env, SHOPLAB_RELEASE: release }, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(`${BASE}/health`)).ok) return child; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 100));
  }
  child.kill();
  throw new Error('ShopLab did not start');
}

export const table = (head, rows) =>
  [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map(r => `| ${r.map(c => String(c ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ')).join(' | ')} |`)].join('\n');
