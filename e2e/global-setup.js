/**
 * Reset throwaway DB and seed two companies with their own Bin rows.
 * Credentials written for Playwright helpers (never production).
 */
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const backend = path.join(root, 'backend');
const authDir = path.join(root, 'e2e', '.auth');
const credPath = path.join(authDir, 'credentials.json');

export default async function globalSetup() {
  dotenv.config({ path: path.join(backend, '.env.test'), override: true });
  process.env.NODE_ENV = 'test';
  process.env.LOAD_ENV_TEST = '1';

  const reset = spawnSync('node', [path.join(root, 'scripts', 'test-db-reset.mjs')], {
    cwd: root,
    env: process.env,
    stdio: 'inherit',
    shell: true,
  });
  if (reset.status !== 0) {
    throw new Error('E2E global setup: test DB reset failed');
  }

  const { createCompanyFactory } = await import('../backend/tests/factories/companyFactory.js');
  const { createUserFactory } = await import('../backend/tests/factories/userFactory.js');
  const { createLeadFactory } = await import('../backend/tests/factories/leadFactory.js');
  const { softDeleteLeads } = await import('../backend/src/services/binService.js');

  const companyA = await createCompanyFactory({
    name: process.env.SEED_COMPANY_NAME || 'E2E Company Alpha',
    modules: ['LEADS', 'FOLLOW_UPS', 'CALLS', 'TEAMS'],
    plan: 'PROFESSIONAL',
    tier: 'PROFESSIONAL',
  });
  const companyB = await createCompanyFactory({
    name: 'E2E Company Beta',
    modules: ['LEADS', 'FOLLOW_UPS', 'CALLS', 'TEAMS'],
    plan: 'PROFESSIONAL',
    tier: 'PROFESSIONAL',
  });

  const password = process.env.SEED_ADMIN_PASSWORD || 'Test@1234A';
  const adminA = await createUserFactory(companyA.id, 'SUPER_ADMIN', {
    email: process.env.SEED_ADMIN_EMAIL || 'superadmin@pexbit.test',
    password,
    phone: process.env.SEED_ADMIN_PHONE || '9000000001',
    name: 'E2E Super Admin A',
  });
  const adminB = await createUserFactory(companyB.id, 'SUPER_ADMIN', {
    email: 'admin.beta@pexbit.test',
    password,
    phone: '9000000002',
    name: 'E2E Super Admin B',
  });

  const leadA = await createLeadFactory(companyA.id, {
    customerName: 'Alpha Bin Customer',
    assignedToId: adminA.id,
  });
  const leadB = await createLeadFactory(companyB.id, {
    customerName: 'Beta Only Bin Customer',
    assignedToId: adminB.id,
  });

  await softDeleteLeads({
    companyId: companyA.id,
    leadIds: [leadA.id],
    deletedBy: adminA,
  });
  await softDeleteLeads({
    companyId: companyB.id,
    leadIds: [leadB.id],
    deletedBy: adminB,
  });

  fs.mkdirSync(authDir, { recursive: true });
  const payload = {
    password,
    companyA: {
      id: companyA.id,
      name: companyA.name,
      adminEmail: adminA.email,
      binCustomer: 'Alpha Bin Customer',
    },
    companyB: {
      id: companyB.id,
      name: companyB.name,
      adminEmail: adminB.email,
      binCustomer: 'Beta Only Bin Customer',
    },
  };
  fs.writeFileSync(credPath, JSON.stringify(payload, null, 2));

  const prisma = (await import('../backend/src/config/db.js')).default;
  await prisma.$disconnect();
}
