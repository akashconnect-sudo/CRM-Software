#!/usr/bin/env node
/**
 * Drop+recreate schema on the throwaway test database via prisma db push.
 * Never targets production — requires DATABASE_URL from backend/.env.test.
 */
import { spawnSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const backend = path.join(root, 'backend');
dotenv.config({ path: path.join(backend, '.env.test'), override: true });
process.env.NODE_ENV = 'test';

const url = process.env.DATABASE_URL || '';
if (!/pexbit_crm_test|_test|test_/i.test(url)) {
  console.error('Refusing to reset: DATABASE_URL does not look like a test database.');
  console.error('Expected name containing pexbit_crm_test (see backend/.env.test).');
  process.exit(1);
}

console.log('Resetting test database schema…');
const r = spawnSync(
  'npx',
  ['prisma', 'db', 'push', '--force-reset', '--accept-data-loss', '--skip-generate'],
  {
    cwd: backend,
    env: process.env,
    stdio: 'inherit',
    shell: true,
  }
);
process.exit(r.status ?? 1);
