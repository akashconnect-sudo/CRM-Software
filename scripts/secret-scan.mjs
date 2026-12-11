#!/usr/bin/env node
/**
 * Lightweight secret scan when gitleaks is unavailable.
 * Fails on high-confidence patterns in tracked source (not node_modules / reports).
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const reportPath = path.join(root, 'reports', 'security', 'secret-scan.json');

const SKIP_DIRS = new Set([
  'node_modules',
  'dist',
  'coverage',
  'reports',
  '.git',
  '.vercel',
  'playwright-report',
  'test-results',
  'e2e/.auth',
]);

const SKIP_FILES = [
  /\.env\.test$/i,
  /package-lock\.json$/i,
  /\.png$/i,
  /\.jpg$/i,
  /\.webp$/i,
  /\.webm$/i,
  /\.zip$/i,
  /\.lcov$/i,
];

const RULES = [
  {
    id: 'aws-access-key',
    re: /\bAKIA[0-9A-Z]{16}\b/g,
  },
  {
    id: 'generic-secret-assignment',
    re: /\b(api[_-]?key|secret[_-]?key|private[_-]?key|aws_secret)\s*[:=]\s*['"][^'"]{16,}['"]/gi,
  },
  {
    id: 'pem-private-key',
    re: /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/g,
  },
  {
    id: 'slack-token',
    re: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/g,
  },
];

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const full = path.join(dir, name);
    const rel = path.relative(root, full).replace(/\\/g, '/');
    if (SKIP_DIRS.has(rel.split('/')[0])) continue;
    const st = fs.statSync(full);
    if (st.isDirectory()) {
      if (rel.includes('node_modules') || rel.startsWith('reports/')) continue;
      walk(full, out);
    } else if (st.isFile() && st.size < 1_500_000) {
      if (SKIP_FILES.some((re) => re.test(rel))) continue;
      out.push(full);
    }
  }
  return out;
}

const findings = [];
for (const file of walk(root)) {
  const rel = path.relative(root, file).replace(/\\/g, '/');
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    continue;
  }
  // Skip binary-ish
  if (text.includes('\u0000')) continue;

  for (const rule of RULES) {
    rule.re.lastIndex = 0;
    let m;
    while ((m = rule.re.exec(text))) {
      const line = text.slice(0, m.index).split(/\r?\n/).length;
      findings.push({ rule: rule.id, file: rel, line, sample: m[0].slice(0, 24) + '…' });
    }
  }
}

fs.mkdirSync(path.dirname(reportPath), { recursive: true });
fs.writeFileSync(reportPath, JSON.stringify({ at: new Date().toISOString(), findings }, null, 2));

if (findings.length) {
  console.error(`[secret-scan] ${findings.length} finding(s):`);
  for (const f of findings.slice(0, 20)) {
    console.error(`  - ${f.rule} @ ${f.file}:${f.line}`);
  }
  process.exit(1);
}

console.log('[secret-scan] no high-confidence secrets found');
process.exit(0);
