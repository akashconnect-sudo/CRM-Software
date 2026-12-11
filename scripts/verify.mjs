#!/usr/bin/env node
/**
 * Runs every verify stage in order; stops at first failure.
 * Prints a summary table: stage | status | duration | notes
 */
import { spawnSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const reportsDir = path.join(root, 'reports');
fs.mkdirSync(path.join(reportsDir, 'junit'), { recursive: true });
fs.mkdirSync(path.join(reportsDir, 'html'), { recursive: true });
fs.mkdirSync(path.join(reportsDir, 'coverage'), { recursive: true });

const stages = [
  { id: 'lint', cmd: 'npm', args: ['run', 'lint'] },
  { id: 'typecheck', cmd: 'npm', args: ['run', 'typecheck'] },
  { id: 'format:check', cmd: 'npm', args: ['run', 'format:check'] },
  { id: 'deps:check', cmd: 'npm', args: ['run', 'deps:check'] },
  { id: 'static:gate', cmd: 'npm', args: ['run', 'static:gate'] },
  { id: 'build', cmd: 'npm', args: ['run', 'build'] },
  { id: 'test:unit', cmd: 'npm', args: ['run', 'test:unit'] },
  { id: 'test:integration', cmd: 'npm', args: ['run', 'test:integration'] },
  { id: 'test:e2e', cmd: 'npm', args: ['run', 'test:e2e'] },
  { id: 'test:a11y', cmd: 'npm', args: ['run', 'test:a11y'] },
  { id: 'test:security', cmd: 'npm', args: ['run', 'test:security'] },
  { id: 'test:perf', cmd: 'npm', args: ['run', 'test:perf'] },
  { id: 'test:migrations', cmd: 'npm', args: ['run', 'test:migrations'] },
];

const only = process.env.VERIFY_STAGES
  ? process.env.VERIFY_STAGES.split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  : null;

const results = [];

function fmtMs(ms) {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

console.log('\n══════════════════════════════════════════');
console.log(' Pexbit CRM — verify (stop on first fail)');
console.log('══════════════════════════════════════════\n');

for (const stage of stages) {
  if (only && !only.includes(stage.id)) continue;
  process.stdout.write(`→ ${stage.id} … `);
  const started = Date.now();
  const r = spawnSync(stage.cmd, stage.args, {
    cwd: root,
    env: { ...process.env, FORCE_COLOR: '1' },
    stdio: 'inherit',
    shell: true,
  });
  const durationMs = Date.now() - started;
  const ok = (r.status ?? 1) === 0;
  results.push({
    stage: stage.id,
    status: ok ? 'PASS' : 'FAIL',
    duration: fmtMs(durationMs),
    durationMs,
    exit: r.status ?? 1,
  });
  console.log(ok ? `PASS (${fmtMs(durationMs)})` : `FAIL (${fmtMs(durationMs)})`);
  if (!ok) break;
}

console.log('\n┌─────────────────────┬────────┬──────────┐');
console.log('│ Stage               │ Status │ Duration │');
console.log('├─────────────────────┼────────┼──────────┤');
for (const row of results) {
  console.log(`│ ${row.stage.padEnd(19)} │ ${row.status.padEnd(6)} │ ${row.duration.padEnd(8)} │`);
}
console.log('└─────────────────────┴────────┴──────────┘\n');

const summaryPath = path.join(reportsDir, 'verify-summary.json');
fs.writeFileSync(summaryPath, JSON.stringify({ at: new Date().toISOString(), results }, null, 2));
console.log(`Summary written to ${path.relative(root, summaryPath)}`);

const failed = results.find((r) => r.status === 'FAIL');
if (failed) {
  console.error(`Stopped at failed stage: ${failed.stage}`);
  process.exit(1);
}
console.log('All requested stages passed.');
process.exit(0);
