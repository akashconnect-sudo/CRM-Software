import './loadTestEnv.js';
import { beforeAll, afterAll, beforeEach } from 'vitest';
import { resetTestDatabase, disconnectTestDb } from './db.js';
import { clearSentMail } from '../mocks/mailCapture.js';
import { clearMockCalls } from '../mocks/ivrProvider.js';
import { resetPhoneSeq } from '../factories/phone.js';

beforeAll(async () => {
  // Schema already pushed in globalSetup; ensure connection works.
  const prisma = (await import('../../src/config/db.js')).default;
  await prisma.$queryRaw`SELECT 1`;
});

beforeEach(async () => {
  await resetTestDatabase();
  clearSentMail();
  clearMockCalls();
  resetPhoneSeq();
});

afterAll(async () => {
  await disconnectTestDb();
});
