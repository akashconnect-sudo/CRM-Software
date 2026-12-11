#!/usr/bin/env node
/**
 * Production build gate: backend prisma generate + frontend vite build,
 * then re-run static gate against dist/.
 */
import { spawnSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function run(cmd, args, cwd) {
  console.log(`\n$ ${cmd} ${args.join(' ')}`);
  const r = spawnSync(cmd, args, { cwd, env: process.env, stdio: 'inherit', shell: true });
  return r.status ?? 1;
}

let code = run('npx', ['prisma', 'generate', '--schema=backend/prisma/schema.prisma'], root);
if (code !== 0) {
  console.warn(
    '[build] prisma generate failed (often EPERM while API holds the engine DLL) — continuing if client exists'
  );
  const client = path.join(root, 'backend', 'node_modules', '.prisma', 'client', 'index.js');
  if (!fs.existsSync(client)) {
    console.error('Prisma client missing — stop the API and re-run build');
    process.exit(1);
  }
}

code = run('npm', ['run', 'build', '--prefix', 'frontend'], root);
if (code !== 0) process.exit(code);

code = run('node', ['scripts/static-gate.mjs'], root);
process.exit(code);
