#!/usr/bin/env node
/**
 * Stage 1 static gate — banned leftovers, secret-looking literals, sensitive logs.
 * Scans source (not node_modules, reports, dist, .env files with real secrets).
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const IGNORE_DIRS = new Set([
  'node_modules',
  'dist',
  'reports',
  'coverage',
  '.git',
  '.history',
  '.vercel',
  'playwright-report',
  'test-results',
  '.lighthouseci',
  '__pycache__',
  '.venv',
  'ollama-bin',
  'agent-transcripts',
]);

const EXT = /\.(js|jsx|mjs|cjs|ts|tsx|py|json|html|css|md|yml|yaml)$/i;

/** Patterns that must not appear in application source. */
const BANNED = [
  { id: 'welcome-abroad', re: /welcome\s+abroad/i, tip: 'Replace with Welcome to PEXBIT CRM' },
  { id: 'welcome-aboard', re: /welcome\s+aboard/i, tip: 'Replace with Welcome to PEXBIT CRM' },
  { id: 'salesleadcrm', re: /salesleadcrm/i, tip: 'Remove legacy name' },
  { id: 'sales-crm-ipi', re: /sales-crm-ipi/i, tip: 'Remove legacy name' },
  { id: 'duckdns', re: /duckdns/i, tip: 'Remove legacy host' },
  {
    id: 'vercel.app-hardcode',
    re: /vercel\.app/i,
    tip: 'Do not hard-code *.vercel.app hosts; use env FRONTEND_URL / CORS_ORIGIN / VERCEL_*',
  },
];

const SECRET_LITERALS = [
  { id: 'aws-key', re: /AKIA[0-9A-Z]{16}/ },
  { id: 'github-pat', re: /ghp_[A-Za-z0-9]{36}/ },
  { id: 'slack-token', re: /xox[baprs]-[A-Za-z0-9-]{10,}/ },
  { id: 'stripe-live', re: /sk_live_[A-Za-z0-9]+/ },
  { id: 'private-key-block', re: /-----BEGIN (RSA |EC )?PRIVATE KEY-----/ },
];

const SENSITIVE_LOG =
  /console\.(log|debug|info|warn|error)\s*\([^;]*(password|smtpPass|SMTP_PASS|jwtSecret|JWT_SECRET|apiSecret|API_SECRET|private[_-]?key)\b/i;

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    if (
      entry.name.startsWith('.env') &&
      !entry.name.endsWith('.example') &&
      !entry.name.endsWith('.test')
    ) {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (EXT.test(entry.name)) out.push(full);
  }
  return out;
}

const files = walk(root);
const findings = [];

for (const file of files) {
  const rel = path.relative(root, file);
  // Allow this gate script and docs that mention banned strings as documentation of the check
  if (rel.replace(/\\/g, '/').startsWith('scripts/static-gate')) continue;

  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    continue;
  }

  for (const rule of BANNED) {
    if (rule.re.test(text)) {
      const line = text.split(/\r?\n/).findIndex((l) => rule.re.test(l)) + 1;
      findings.push({ file: rel, line, rule: rule.id, tip: rule.tip });
    }
  }
  for (const rule of SECRET_LITERALS) {
    if (rule.re.test(text)) {
      const line = text.split(/\r?\n/).findIndex((l) => rule.re.test(l)) + 1;
      findings.push({ file: rel, line, rule: rule.id, tip: 'Remove committed secret' });
    }
  }
  if (SENSITIVE_LOG.test(text)) {
    const line = text.split(/\r?\n/).findIndex((l) => SENSITIVE_LOG.test(l)) + 1;
    findings.push({
      file: rel,
      line,
      rule: 'sensitive-console',
      tip: 'Do not console.log passwords/secrets/tokens',
    });
  }
}

// Build artifact scan (if dist exists)
const distDir = path.join(root, 'frontend', 'dist');
if (fs.existsSync(distDir)) {
  for (const file of walk(distDir)) {
    const text = fs.readFileSync(file, 'utf8');
    for (const rule of [...BANNED, ...SECRET_LITERALS]) {
      if (rule.re.test(text)) {
        findings.push({
          file: path.relative(root, file),
          line: 0,
          rule: `build:${rule.id}`,
          tip: rule.tip || 'Banned string in production build',
        });
      }
    }
  }
}

if (findings.length) {
  console.error('\nStatic gate FAILED:\n');
  for (const f of findings) {
    console.error(`  [${f.rule}] ${f.file}:${f.line} — ${f.tip}`);
  }
  console.error(`\n${findings.length} finding(s)\n`);
  process.exit(1);
}

console.log(`Static gate OK — scanned ${files.length} files, 0 findings`);
