/**
 * Calendar events + CALENDAR_EVENT notification type.
 * Run: node prisma/apply-calendar-events-migration.js
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function addEnumValue(typeName, value) {
  try {
    await prisma.$executeRawUnsafe(`ALTER TYPE "${typeName}" ADD VALUE '${value}'`);
    console.log(`Added ${typeName}.${value}`);
  } catch (e) {
    if (String(e.message).includes('already exists')) {
      console.log(`${typeName}.${value} already exists`);
    } else {
      throw e;
    }
  }
}

async function main() {
  await prisma.$executeRawUnsafe(`
    DO $$ BEGIN
      CREATE TYPE "CalendarEventType" AS ENUM ('MEETING', 'DEADLINE', 'TASK', 'REMINDER');
    EXCEPTION
      WHEN duplicate_object THEN null;
    END $$;
  `);
  console.log('CalendarEventType ready');

  await addEnumValue('NotificationType', 'CALENDAR_EVENT');

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "calendar_events" (
      "id" TEXT PRIMARY KEY,
      "company_id" TEXT NOT NULL REFERENCES "companies"("id") ON DELETE CASCADE,
      "created_by_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
      "title" TEXT NOT NULL,
      "type" "CalendarEventType" NOT NULL DEFAULT 'MEETING',
      "scheduled_at" TIMESTAMP(3) NOT NULL,
      "remarks" TEXT,
      "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "calendar_events_company_id_scheduled_at_idx"
      ON "calendar_events"("company_id", "scheduled_at");
  `);
  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "calendar_events_created_by_id_idx"
      ON "calendar_events"("created_by_id");
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "calendar_event_assignees" (
      "id" TEXT PRIMARY KEY,
      "event_id" TEXT NOT NULL REFERENCES "calendar_events"("id") ON DELETE CASCADE,
      "user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
      "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "calendar_event_assignees_event_id_user_id_key" UNIQUE ("event_id", "user_id")
    );
  `);
  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "calendar_event_assignees_user_id_idx"
      ON "calendar_event_assignees"("user_id");
  `);

  console.log('calendar_events tables ready');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
