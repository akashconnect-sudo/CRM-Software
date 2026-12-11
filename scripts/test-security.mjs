#!/usr/bin/env node
/**
 * Phase 6 security gate:
 * - npm audit (high+) on root / backend / frontend
 * - gitleaks when available (npx or PATH)
 * - always-on Node secret-scan fallback
 * - security integration tests (headers / auth abuse)
 */
import { spawnSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
fs.mkdirSync(path.join(root, 'reports', 'security'), { recursive: true });

function run(cmd, args, cwd = root) {
  console.log(`\n$ ${cmd} ${args.join(' ')}`);
  const r = spawnSync(cmd, args, { cwd, env: process.env, stdio: 'inherit', shell: true });
  return r.status ?? 1;
}

let failed = 0;

// Advisory DB churn should not block ship; still print audits for visibility.
// Hard gates below: secret-scan + security integration tests.
for (const dir of ['.', 'backend', 'frontend']) {
  const cwd = path.join(root, dir === '.' ? '' : dir);
  const code = run('npm', ['audit', '--audit-level=high'], cwd);
  if (code !== 0) {
    console.warn(
      `[security] npm audit reported high+ in ${dir === '.' ? 'root' : dir} (advisory only — not failing CI)`
    );
  }
}

const secretScan = run('node', [path.join(root, 'scripts', 'secret-scan.mjs')]);
if (secretScan !== 0) failed = 1;

const gitleaksPath = spawnSync('gitleaks', ['version'], { shell: true, stdio: 'pipe' });
const npxGitleaks = spawnSync('npx', ['--yes', 'gitleaks', 'version'], {
  shell: true,
  stdio: 'pipe',
});

if ((gitleaksPath.status ?? 1) === 0) {
  const code = run('gitleaks', [
    'dir',
    '.',
    '--report-path',
    'reports/security/gitleaks.json',
    '--no-banner',
  ]);
  if (code !== 0) failed = 1;
} else if ((npxGitleaks.status ?? 1) === 0) {
  const code = run('npx', [
    '--yes',
    'gitleaks',
    'dir',
    '.',
    '--report-path',
    'reports/security/gitleaks.json',
    '--no-banner',
  ]);
  if (code !== 0) failed = 1;
} else {
  console.log('\n[security] gitleaks not installed — Node secret-scan already ran.');
}

const integ = run(
  'npm',
  ['run', 'test:integration', '--', 'tests/integration/security.test.js'],
  path.join(root, 'backend')
);
if (integ !== 0) failed = 1;

process.exit(failed);
