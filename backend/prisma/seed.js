/**
 * Fresh-DB seed: one demo company (organization) + one SUPER_ADMIN.
 * Idempotent — skips if the seed email already exists.
 *
 * Env (optional overrides — see backend/.env.example):
 *   SEED_COMPANY_NAME, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD, SEED_ADMIN_PHONE
 */
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env'), override: true });

const { createCompany } = await import('../src/services/companyService.js');
const prisma = new PrismaClient();

async function main() {
  const companyName = String(process.env.SEED_COMPANY_NAME || 'Pexbit Demo').trim();
  const email = String(process.env.SEED_ADMIN_EMAIL || 'admin@pexbit.in').trim().toLowerCase();
  const password = String(process.env.SEED_ADMIN_PASSWORD || 'ChangeMe@123');
  const phone = String(process.env.SEED_ADMIN_PHONE || '9999999999').replace(/\D/g, '').slice(-10);

  const existingUser = await prisma.user.findFirst({
    where: { email },
    select: { id: true, companyId: true, role: true },
  });

  if (existingUser) {
    console.log(`Seed skipped — user already exists: ${email} (${existingUser.role})`);
    return;
  }

  const company = await createCompany({
    name: companyName,
    plan: 'STARTER',
    modules: ['LEADS'],
    tier: 'STARTER',
    billingCycleMonths: 3,
    seatCount: 1,
    contactEmail: email,
    contactPhone: phone,
  });

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: {
      companyId: company.id,
      name: 'Demo Super Admin',
      email,
      phone,
      passwordHash,
      role: 'SUPER_ADMIN',
      department: 'Management',
      status: 'ACTIVE',
    },
    select: { id: true, email: true, role: true, companyId: true },
  });

  console.log('Seeded demo organization + super-admin:');
  console.log(`  companyId: ${company.id}`);
  console.log(`  company:   ${companyName}`);
  console.log(`  email:     ${user.email}`);
  console.log(`  password:  (SEED_ADMIN_PASSWORD)`);
  console.log('Change the password after first login.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
