#!/usr/bin/env node
/**
 * This repo is JavaScript (no TypeScript).
 * - .js / .mjs / .cjs → `node --check`
 * - .jsx → esbuild.transformSync (syntax only)
 */
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

let esbuild;
try {
  esbuild = require(path.join(root, 'frontend', 'node_modules', 'esbuild'));
} catch {
  try {
    esbuild = require('esbuild');
  } catch {
    console.error('esbuild not found — run npm install --prefix frontend');
    process.exit(1);
  }
}

const roots = [
  path.join(root, 'backend', 'src'),
  path.join(root, 'frontend', 'src'),
  path.join(root, 'scripts'),
];

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(js|mjs|cjs|jsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const files = roots.flatMap((r) => walk(r));
const jsFiles = files.filter((f) => /\.(js|mjs|cjs)$/.test(f));
const jsxFiles = files.filter((f) => f.endsWith('.jsx'));
let failed = 0;

for (const file of jsFiles) {
  try {
    execSync(`node --check "${file}"`, { stdio: 'pipe' });
  } catch (err) {
    failed += 1;
    console.error(`Syntax error: ${path.relative(root, file)}`);
    console.error(err.stderr?.toString() || err.message);
  }
}

for (const file of jsxFiles) {
  try {
    esbuild.transformSync(fs.readFileSync(file, 'utf8'), {
      loader: 'jsx',
      sourcefile: file,
      logLevel: 'silent',
    });
  } catch (err) {
    failed += 1;
    console.error(`JSX syntax error: ${path.relative(root, file)}`);
    console.error(err.message);
  }
}

if (failed) {
  console.error(`\nTypecheck/syntax failed: ${failed} file(s) (scanned ${files.length})`);
  process.exit(1);
}
console.log(`Typecheck/syntax OK: ${jsFiles.length} JS + ${jsxFiles.length} JSX files`);
