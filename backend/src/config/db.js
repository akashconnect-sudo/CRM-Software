import './hydrateDbEnv.js';
import './env.js';
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis;

const SOFT_DELETE_MODELS = new Set(['Lead', 'FollowUp', 'Note', 'CallLog']);
const SOFT_DELETE_READ_ACTIONS = new Set([
  'findMany',
  'findFirst',
  'findUnique',
  'findFirstOrThrow',
  'findUniqueOrThrow',
  'count',
  'aggregate',
  'groupBy',
]);

function injectNotDeleted(params) {
  if (!SOFT_DELETE_MODELS.has(params.model)) return;
  if (!SOFT_DELETE_READ_ACTIONS.has(params.action)) return;
  if (!params.args) params.args = {};
  if (!params.args.where) params.args.where = {};
  if (!Object.prototype.hasOwnProperty.call(params.args.where, 'deletedAt')) {
    params.args.where.deletedAt = null;
  }
}

function createClient() {
  const client = new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

  // Call logs / recordings must never be deleted via Prisma client.
  // Lead unlink uses updateMany (leadId = null) and remains allowed.
  // Maintenance scripts that wipe data should use raw SQL (see clear-data.js).
  // Soft-deleted CRM rows stay hidden from live reads unless deletedAt is set explicitly
  // (Bin restore/purge / list soft-deleted).
  client.$use(async (params, next) => {
    if (
      params.model === 'CallLog' &&
      (params.action === 'delete' || params.action === 'deleteMany')
    ) {
      throw new Error(
        'CallLog deletion is forbidden. Call recordings and logs are retained permanently.'
      );
    }
    injectNotDeleted(params);
    return next(params);
  });

  return client;
}

/** Single Prisma client per process — reuse across requests */
const prisma = globalForPrisma.prisma ?? createClient();
globalForPrisma.prisma = prisma;

export default prisma;
