#!/usr/bin/env node
/**
 * Runs Playwright axe suite (chromium).
 */
import { spawnSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const r = spawnSync('npx', ['playwright', 'test', 'e2e/a11y.spec.js', '--project=chromium'], {
  cwd: root,
  env: process.env,
  stdio: 'inherit',
  shell: true,
});
process.exit(r.status ?? 1);
