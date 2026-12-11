#!/usr/bin/env node
/**
 * Phase 7: k6 smoke against test API when k6 is installed.
 * Without k6, runs a Node HTTP latency smoke so the gate still exercises the API.
 */
import { spawn, spawnSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import http from 'http';
import dotenv from 'dotenv';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const smoke = path.join(root, 'perf', 'smoke.js');
const reports = path.join(root, 'reports', 'perf');
fs.mkdirSync(reports, { recursive: true });
dotenv.config({ path: path.join(root, 'backend', '.env.test'), override: true });

const apiPort = process.env.E2E_API_PORT || process.env.PORT || '5001';
const healthUrl = `http://127.0.0.1:${apiPort}/api/health`;

function waitHealth(timeoutMs = 45000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const tick = () => {
      const req = http.get(healthUrl, (res) => {
        res.resume();
        if (res.statusCode === 200) return resolve();
        if (Date.now() - started > timeoutMs) return reject(new Error('health timeout'));
        setTimeout(tick, 500);
      });
      req.on('error', () => {
        if (Date.now() - started > timeoutMs) return reject(new Error('health timeout'));
        setTimeout(tick, 500);
      });
    };
    tick();
  });
}

async function withTestApi(fn) {
  let child = null;
  let startedHere = false;
  try {
    await waitHealth(1500);
  } catch {
    startedHere = true;
    child = spawn('node', ['src/index.js'], {
      cwd: path.join(root, 'backend'),
      env: { ...process.env, NODE_ENV: 'test', LOAD_ENV_TEST: '1', PORT: String(apiPort) },
      stdio: 'ignore',
      shell: true,
    });
    await waitHealth(60000);
  }
  try {
    return await fn();
  } finally {
    if (startedHere && child) {
      child.kill('SIGTERM');
    }
  }
}

function nodeLatencySmoke() {
  return new Promise((resolve) => {
    const samples = [];
    let left = 20;
    const hit = () => {
      const t0 = Date.now();
      http
        .get(healthUrl, (res) => {
          res.resume();
          samples.push({ ms: Date.now() - t0, status: res.statusCode });
          left -= 1;
          if (left <= 0) return resolve(samples);
          setTimeout(hit, 50);
        })
        .on('error', (err) => {
          samples.push({ ms: Date.now() - t0, status: 0, error: String(err.message) });
          left -= 1;
          if (left <= 0) return resolve(samples);
          setTimeout(hit, 50);
        });
    };
    hit();
  });
}

const k6 = spawnSync('k6', ['version'], { shell: true, stdio: 'pipe' });

await withTestApi(async () => {
  if ((k6.status ?? 1) === 0) {
    const r = spawnSync(
      'k6',
      ['run', `--out=json=${path.join(reports, 'k6-smoke.json')}`, smoke],
      {
        cwd: root,
        env: { ...process.env, BASE_URL: healthUrl },
        stdio: 'inherit',
        shell: true,
      }
    );
    process.exit(r.status ?? 1);
  }

  console.log('[perf] k6 not installed — running Node latency smoke against test API.');
  const samples = await nodeLatencySmoke();
  const ok = samples.filter((s) => s.status === 200);
  const p95 = [...ok.map((s) => s.ms)].sort((a, b) => a - b)[Math.floor(ok.length * 0.95)] || 0;
  const report = {
    at: new Date().toISOString(),
    mode: 'node-latency',
    samples: samples.length,
    ok: ok.length,
    p95Ms: p95,
  };
  fs.writeFileSync(path.join(reports, 'node-smoke.json'), JSON.stringify(report, null, 2));
  console.log(`[perf] ${ok.length}/${samples.length} OK, p95=${p95}ms`);
  if (ok.length < samples.length * 0.95 || p95 > 2000) {
    console.error('[perf] latency smoke failed thresholds');
    process.exit(1);
  }
  process.exit(0);
});
