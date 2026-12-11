import { execSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import prisma from '../../src/config/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, '../..');

/**
 * Push Prisma schema to the test database (fresh schema sync).
 * Uses db push because this repo historically has no checked-in migrate history.
 */
export function pushTestSchema() {
  execSync('npx prisma db push --skip-generate --accept-data-loss --force-reset', {
    cwd: backendRoot,
    env: {
      ...process.env,
      NODE_ENV: 'test',
      // Ensure Prisma CLI does not prefer backend/.env over the test URL already in process.env
      DOTENV_CONFIG_PATH: path.join(backendRoot, '.env.test'),
    },
    stdio: 'inherit',
  });
}

/** Truncate all app tables between tests (keeps schema). */
export async function resetTestDatabase() {
  const tables = await prisma.$queryRaw`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename NOT LIKE '_prisma%'
  `;
  if (!tables.length) return;
  const names = tables.map((t) => `"${t.tablename}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${names} RESTART IDENTITY CASCADE`);
}

export async function disconnectTestDb() {
  await prisma.$disconnect();
}
