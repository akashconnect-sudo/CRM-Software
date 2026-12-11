#!/usr/bin/env node
/**
 * Unused dependency check via depcheck (backend + frontend + root).
 * Missing deps fail; unused deps warn but fail the gate so they get cleaned up.
 */
import { spawnSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function runDepcheck(cwd, label) {
  console.log(`\n==> depcheck ${label}`);
  const r = spawnSync(
    'npx',
    [
      '--yes',
      'depcheck',
      '--ignores=@prisma/client,prisma,concurrently,kill-port,@vitejs/plugin-react,autoprefixer,postcss,tailwindcss,vite,@vitest/coverage-v8,jsdom,vitest,supertest,@playwright/test,eslint,eslint-plugin-react-hooks,eslint-plugin-react-refresh,@eslint/js,globals,prettier,sharp',
      '--ignore-patterns=scripts/**',
      '--json',
    ],
    { cwd, encoding: 'utf8', shell: true, env: process.env }
  );
  let data = {};
  try {
    data = JSON.parse(r.stdout || '{}');
  } catch {
    console.error(r.stdout || r.stderr);
    return 1;
  }
  const unused = [...(data.dependencies || []), ...(data.devDependencies || [])];
  const missing = Object.keys(data.missing || {});
  if (unused.length) console.error(`  unused: ${unused.join(', ')}`);
  if (missing.length) console.error(`  missing: ${missing.join(', ')}`);
  fs.mkdirSync(path.join(root, 'reports'), { recursive: true });
  fs.writeFileSync(
    path.join(root, 'reports', `depcheck-${label}.json`),
    JSON.stringify(data, null, 2)
  );
  if (missing.length || unused.length) return 1;
  console.log('  clean');
  return 0;
}

let failed = 0;
failed |= runDepcheck(path.join(root, 'backend'), 'backend');
failed |= runDepcheck(path.join(root, 'frontend'), 'frontend');
process.exit(failed ? 1 : 0);
