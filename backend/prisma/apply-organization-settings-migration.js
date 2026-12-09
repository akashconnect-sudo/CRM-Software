/**
 * Adds organization_settings table (per-company UI/product config).
 * Run: node prisma/apply-organization-settings-migration.js && npx prisma generate && npx prisma db push
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function tableExists(table) {
  const rows = await prisma.$queryRaw`
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = ${table}
    LIMIT 1
  `;
  return rows.length > 0;
}

async function main() {
  console.log('Organization settings migration…');

  if (!(await tableExists('organization_settings'))) {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE "organization_settings" (
        "company_id" TEXT NOT NULL,
        "config" JSONB NOT NULL DEFAULT '{}',
        "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "organization_settings_pkey" PRIMARY KEY ("company_id"),
        CONSTRAINT "organization_settings_company_id_fkey"
          FOREIGN KEY ("company_id") REFERENCES "companies"("id")
          ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);
    console.log('Created organization_settings');
  } else {
    console.log('organization_settings already exists');
  }

  console.log('Done.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
