/**
 * Additive Pex AI tables + subscription credit columns.
 * Local only — does not run on prod from CI.
 * Run: node prisma/apply-pex-ai-migration.js && npx prisma generate
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function columnExists(table, column) {
  const rows = await prisma.$queryRaw`
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = ${table} AND column_name = ${column}
    LIMIT 1
  `;
  return rows.length > 0;
}

async function tableExists(table) {
  const rows = await prisma.$queryRaw`
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = ${table}
    LIMIT 1
  `;
  return rows.length > 0;
}

async function ensureEnum(name, values) {
  const exists = await prisma.$queryRaw`
    SELECT 1 FROM pg_type WHERE typname = ${name} LIMIT 1
  `;
  if (!exists.length) {
    const listed = values.map((v) => `'${v}'`).join(', ');
    await prisma.$executeRawUnsafe(`CREATE TYPE "${name}" AS ENUM (${listed})`);
    console.log(`Created enum ${name}`);
    return;
  }
  for (const value of values) {
    const has = await prisma.$queryRaw`
      SELECT 1
      FROM pg_enum e
      JOIN pg_type t ON t.oid = e.enumtypid
      WHERE t.typname = ${name} AND e.enumlabel = ${value}
      LIMIT 1
    `;
    if (!has.length) {
      await prisma.$executeRawUnsafe(`ALTER TYPE "${name}" ADD VALUE IF NOT EXISTS '${value}'`);
      console.log(`Added ${name}.${value}`);
    }
  }
}

async function main() {
  console.log('Pex AI migration…');

  await ensureEnum('AiMessageRole', ['USER', 'ASSISTANT', 'SYSTEM', 'TOOL']);
  await ensureEnum('AiFeedbackVote', ['UP', 'DOWN']);
  await ensureEnum('AiActionStatus', [
    'PENDING',
    'CONFIRMED',
    'EXECUTED',
    'CANCELLED',
    'FAILED',
  ]);

  if (!(await columnExists('workspace_subscriptions', 'ai_credits_monthly'))) {
    await prisma.$executeRawUnsafe(`
      ALTER TABLE "workspace_subscriptions"
        ADD COLUMN "ai_credits_monthly" INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN "ai_credits_used" INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN "ai_credits_reset_at" TIMESTAMPTZ
    `);
    console.log('Added workspace_subscriptions AI credit columns');
  }

  if (!(await tableExists('ai_conversations'))) {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE "ai_conversations" (
        "id" TEXT PRIMARY KEY,
        "company_id" TEXT NOT NULL REFERENCES "companies"("id") ON DELETE CASCADE,
        "user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "title" TEXT,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await prisma.$executeRawUnsafe(
      `CREATE INDEX "ai_conversations_company_user_updated_idx"
       ON "ai_conversations" ("company_id", "user_id", "updated_at")`
    );
    console.log('Created ai_conversations');
  }

  if (!(await tableExists('ai_messages'))) {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE "ai_messages" (
        "id" TEXT PRIMARY KEY,
        "conversation_id" TEXT NOT NULL REFERENCES "ai_conversations"("id") ON DELETE CASCADE,
        "company_id" TEXT NOT NULL REFERENCES "companies"("id") ON DELETE CASCADE,
        "role" "AiMessageRole" NOT NULL,
        "content" TEXT NOT NULL,
        "tool_calls" JSONB,
        "tokens_in" INTEGER,
        "tokens_out" INTEGER,
        "model" TEXT,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await prisma.$executeRawUnsafe(
      `CREATE INDEX "ai_messages_conversation_created_idx"
       ON "ai_messages" ("conversation_id", "created_at")`
    );
    await prisma.$executeRawUnsafe(
      `CREATE INDEX "ai_messages_company_created_idx"
       ON "ai_messages" ("company_id", "created_at")`
    );
    console.log('Created ai_messages');
  }

  if (!(await tableExists('ai_usage_daily'))) {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE "ai_usage_daily" (
        "id" TEXT PRIMARY KEY,
        "company_id" TEXT NOT NULL REFERENCES "companies"("id") ON DELETE CASCADE,
        "usage_date" DATE NOT NULL,
        "messages" INTEGER NOT NULL DEFAULT 0,
        "tokens_in" INTEGER NOT NULL DEFAULT 0,
        "tokens_out" INTEGER NOT NULL DEFAULT 0,
        "credits_used" INTEGER NOT NULL DEFAULT 0,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE ("company_id", "usage_date")
      )
    `);
    console.log('Created ai_usage_daily');
  }

  if (!(await tableExists('ai_feedback'))) {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE "ai_feedback" (
        "id" TEXT PRIMARY KEY,
        "company_id" TEXT NOT NULL REFERENCES "companies"("id") ON DELETE CASCADE,
        "user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "conversation_id" TEXT REFERENCES "ai_conversations"("id") ON DELETE SET NULL,
        "message_id" TEXT REFERENCES "ai_messages"("id") ON DELETE SET NULL,
        "vote" "AiFeedbackVote" NOT NULL,
        "comment" TEXT,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await prisma.$executeRawUnsafe(
      `CREATE INDEX "ai_feedback_company_created_idx" ON "ai_feedback" ("company_id", "created_at")`
    );
    console.log('Created ai_feedback');
  }

  if (!(await tableExists('ai_actions'))) {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE "ai_actions" (
        "id" TEXT PRIMARY KEY,
        "company_id" TEXT NOT NULL REFERENCES "companies"("id") ON DELETE CASCADE,
        "user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "conversation_id" TEXT REFERENCES "ai_conversations"("id") ON DELETE SET NULL,
        "action_type" TEXT NOT NULL,
        "payload" JSONB NOT NULL,
        "status" "AiActionStatus" NOT NULL DEFAULT 'PENDING',
        "result" JSONB,
        "error" TEXT,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await prisma.$executeRawUnsafe(
      `CREATE INDEX "ai_actions_company_status_created_idx"
       ON "ai_actions" ("company_id", "status", "created_at")`
    );
    console.log('Created ai_actions');
  }

  console.log('Done. Run: npx prisma generate');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
