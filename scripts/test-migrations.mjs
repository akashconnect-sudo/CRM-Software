#!/usr/bin/env node
/**
 * Phase 8: Prisma validate + push to throwaway DB + soft-delete / Bin retention sanity SQL.
 */
import { spawnSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const backend = path.join(root, 'backend');
dotenv.config({ path: path.join(backend, '.env.test'), override: true });
process.env.NODE_ENV = 'test';

function run(args) {
  console.log(`\n$ npx ${args.join(' ')}`);
  const r = spawnSync('npx', args, {
    cwd: backend,
    env: process.env,
    stdio: 'inherit',
    shell: true,
  });
  return r.status ?? 1;
}

let code = run(['prisma', 'validate']);
if (code !== 0) process.exit(code);

code = run(['prisma', 'generate']);
if (code !== 0) {
  console.warn(
    '[migrations] prisma generate failed (often EPERM while API is running) — continuing with existing client'
  );
}

const url = process.env.DATABASE_URL || '';
if (!/pexbit_crm_test|_test/i.test(url)) {
  console.error('Refusing migrate test against non-test DATABASE_URL');
  process.exit(1);
}

code = run(['prisma', 'db', 'push', '--accept-data-loss', '--skip-generate']);
if (code !== 0) process.exit(code);

const prisma = new PrismaClient();
try {
  // Soft-delete / Bin columns required for 30-day per-company retention
  const cols = await prisma.$queryRawUnsafe(`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'leads'
      AND column_name IN ('deleted_at', 'deleted_by_id', 'delete_batch_id', 'company_id')
  `);
  const names = new Set(cols.map((c) => c.column_name || c.columnName));
  for (const need of ['deleted_at', 'deleted_by_id', 'delete_batch_id', 'company_id']) {
    if (![...names].some((n) => String(n).toLowerCase() === need)) {
      console.error(`[migrations] missing leads.${need}`);
      process.exit(1);
    }
  }

  const bin = await prisma.$queryRawUnsafe(`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'bin_items'
      AND column_name IN ('company_id', 'deleted_at', 'batch_id')
  `);
  if (!bin.length) {
    console.error('[migrations] bin_items table / retention columns missing');
    process.exit(1);
  }

  console.log('[migrations] schema OK — company-scoped soft-delete + Bin columns present');
} finally {
  await prisma.$disconnect();
}

process.exit(0);
