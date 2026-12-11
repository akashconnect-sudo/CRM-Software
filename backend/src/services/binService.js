import { randomUUID } from 'crypto';
import prisma from '../config/db.js';
import { env } from '../config/env.js';
import { invalidateDashboardCaches } from '../utils/cache.js';
import { logActivity } from './leadActivityService.js';
import {
  binExpiresAt as binExpiresAtUtc,
  daysUntilPurge as daysUntilPurgeUtc,
  resolveRetentionDays,
} from '../utils/binRetention.js';

const FRIENDLY_ERROR =
  'Something went wrong. Please try again later or contact Pexbit (infopexbit@gmail.com).';

function retentionDays() {
  return resolveRetentionDays(env.binRetentionDays);
}

export function binExpiresAt(deletedAt) {
  return binExpiresAtUtc(deletedAt, retentionDays());
}

export function daysUntilPurge(deletedAt, now = new Date()) {
  return daysUntilPurgeUtc(deletedAt, now, retentionDays());
}

async function writeBinRows(tx, rows) {
  if (!rows.length) return;
  await tx.binItem.createMany({ data: rows });
}

/**
 * Soft-delete leads (+ follow-ups, notes, call logs) into the Bin as one batch.
 */
export async function softDeleteLeads({ companyId, leadIds, deletedBy }) {
  const uniqueIds = [...new Set((leadIds || []).filter(Boolean))];
  if (!uniqueIds.length) return { count: 0, batchId: null };

  const leads = await prisma.lead.findMany({
    where: { companyId, id: { in: uniqueIds }, deletedAt: null },
    select: { id: true, customerName: true, leadNumber: true, phone: true },
  });
  if (!leads.length) return { count: 0, batchId: null };

  const ids = leads.map((l) => l.id);
  const batchId = randomUUID();
  const deletedAt = new Date();
  const deletedById = deletedBy?.id || null;

  await prisma.$transaction(async (tx) => {
    await tx.lead.updateMany({
      where: { companyId, id: { in: ids }, deletedAt: null },
      data: { deletedAt, deletedById, deleteBatchId: batchId },
    });
    await tx.followUp.updateMany({
      where: { leadId: { in: ids }, deletedAt: null },
      data: { deletedAt, deletedById, deleteBatchId: batchId },
    });
    await tx.note.updateMany({
      where: { leadId: { in: ids }, deletedAt: null },
      data: { deletedAt, deletedById, deleteBatchId: batchId },
    });
    await tx.callLog.updateMany({
      where: { companyId, leadId: { in: ids }, deletedAt: null },
      data: { deletedAt, deletedById, deleteBatchId: batchId },
    });

    const soft = { deletedAt: { not: null } };
    const followUps = await tx.followUp.findMany({
      where: { leadId: { in: ids }, deleteBatchId: batchId, ...soft },
      select: { id: true, leadId: true, remarks: true },
    });
    const notes = await tx.note.findMany({
      where: { leadId: { in: ids }, deleteBatchId: batchId, ...soft },
      select: { id: true, leadId: true },
    });
    const calls = await tx.callLog.findMany({
      where: { companyId, leadId: { in: ids }, deleteBatchId: batchId, ...soft },
      select: { id: true, leadId: true },
    });

    const binRows = [
      ...leads.map((l) => ({
        id: randomUUID(),
        companyId,
        itemType: 'LEAD',
        itemId: l.id,
        batchId,
        label: l.customerName || `Lead #${l.leadNumber}`,
        meta: { leadNumber: l.leadNumber, phone: l.phone },
        deletedAt,
        deletedById,
      })),
      ...followUps.map((f) => ({
        id: randomUUID(),
        companyId,
        itemType: 'FOLLOW_UP',
        itemId: f.id,
        batchId,
        label: f.remarks ? `Follow-up: ${f.remarks.slice(0, 80)}` : 'Follow-up',
        meta: { leadId: f.leadId },
        deletedAt,
        deletedById,
      })),
      ...notes.map((n) => ({
        id: randomUUID(),
        companyId,
        itemType: 'NOTE',
        itemId: n.id,
        batchId,
        label: 'Note',
        meta: { leadId: n.leadId },
        deletedAt,
        deletedById,
      })),
      ...calls.map((c) => ({
        id: randomUUID(),
        companyId,
        itemType: 'CALL_LOG',
        itemId: c.id,
        batchId,
        label: 'Call log',
        meta: { leadId: c.leadId },
        deletedAt,
        deletedById,
      })),
    ];
    await writeBinRows(tx, binRows);
  });

  for (const lead of leads) {
    try {
      await logActivity(
        lead.id,
        'STATUS_CHANGED',
        `${deletedBy?.name || 'Someone'} moved ${lead.customerName || 'a customer'} to the Bin`
      );
    } catch {
      /* activity is best-effort; lead is already soft-deleted */
    }
  }

  await invalidateDashboardCaches(companyId);
  return { count: leads.length, batchId, leads };
}

export async function listBinItems({ companyId, itemType, search, take = 100 }) {
  const where = { companyId };
  if (itemType && itemType !== 'ALL') where.itemType = itemType;
  if (search?.trim()) {
    where.label = { contains: search.trim(), mode: 'insensitive' };
  }
  const rows = await prisma.binItem.findMany({
    where,
    orderBy: { deletedAt: 'desc' },
    take: Math.min(take, 200),
    include: {
      deletedBy: { select: { id: true, name: true, gender: true } },
    },
  });
  const now = new Date();
  return rows.map((r) => ({
    ...r,
    daysLeft: daysUntilPurge(r.deletedAt, now),
    purgeAt: binExpiresAt(r.deletedAt).toISOString(),
  }));
}

export async function restoreBatch({ companyId, batchId }) {
  if (!batchId) {
    const err = new Error(FRIENDLY_ERROR);
    err.statusCode = 400;
    throw err;
  }

  const binCount = await prisma.binItem.count({ where: { companyId, batchId } });
  if (!binCount) {
    const err = new Error('That item is no longer in the Bin.');
    err.statusCode = 404;
    throw err;
  }

  const leadBins = await prisma.binItem.findMany({
    where: { companyId, batchId, itemType: 'LEAD' },
  });

  for (const row of leadBins) {
    const lead = await prisma.lead.findFirst({
      where: { id: row.itemId, companyId, deletedAt: { not: null } },
      select: { id: true, phone: true, customerName: true },
    });
    if (!lead?.phone) continue;
    const digits = String(lead.phone).replace(/\D/g, '').slice(-10);
    if (digits.length < 10) continue;
    const conflict = await prisma.lead.findFirst({
      where: {
        companyId,
        deletedAt: null,
        id: { not: lead.id },
        phone: { endsWith: digits },
      },
      select: { id: true },
    });
    if (conflict) {
      const err = new Error(
        'A customer with this phone number already exists. Open that customer or delete it first.'
      );
      err.statusCode = 409;
      throw err;
    }
  }

  // Only this company's leads in this batch — never touch another tenant's rows.
  const companyLeadIds = leadBins.map((r) => r.itemId).filter(Boolean);

  await prisma.$transaction(async (tx) => {
    const soft = { deletedAt: { not: null } };
    await tx.lead.updateMany({
      where: { companyId, deleteBatchId: batchId, ...soft },
      data: { deletedAt: null, deletedById: null, deleteBatchId: null },
    });
    if (companyLeadIds.length) {
      await tx.followUp.updateMany({
        where: { leadId: { in: companyLeadIds }, deleteBatchId: batchId, ...soft },
        data: { deletedAt: null, deletedById: null, deleteBatchId: null },
      });
      await tx.note.updateMany({
        where: { leadId: { in: companyLeadIds }, deleteBatchId: batchId, ...soft },
        data: { deletedAt: null, deletedById: null, deleteBatchId: null },
      });
    }
    await tx.callLog.updateMany({
      where: { companyId, deleteBatchId: batchId, ...soft },
      data: { deletedAt: null, deletedById: null, deleteBatchId: null },
    });
    await tx.binItem.deleteMany({ where: { companyId, batchId } });
  });

  await invalidateDashboardCaches(companyId);
  return { restored: true, batchId };
}

async function permanentlyRemoveBatch(tx, companyId, batchId) {
  // Resolve this company's lead ids first so follow-ups/notes cannot cross tenants.
  const companyLeads = await tx.lead.findMany({
    where: { companyId, deleteBatchId: batchId, deletedAt: { not: null } },
    select: { id: true },
  });
  const companyLeadIds = companyLeads.map((l) => l.id);

  // Call logs: never hard-delete (Prisma middleware). Unlink and leave soft-deleted.
  await tx.callLog.updateMany({
    where: { companyId, deleteBatchId: batchId, deletedAt: { not: null } },
    data: { leadId: null, isLinked: false },
  });
  if (companyLeadIds.length) {
    await tx.followUp.deleteMany({
      where: {
        leadId: { in: companyLeadIds },
        deleteBatchId: batchId,
        deletedAt: { not: null },
      },
    });
    await tx.note.deleteMany({
      where: {
        leadId: { in: companyLeadIds },
        deleteBatchId: batchId,
        deletedAt: { not: null },
      },
    });
  }
  await tx.lead.deleteMany({
    where: { companyId, deleteBatchId: batchId, deletedAt: { not: null } },
  });
  await tx.binItem.deleteMany({ where: { companyId, batchId } });
}

export async function permanentlyDeleteBatch({ companyId, batchId }) {
  const count = await prisma.binItem.count({ where: { companyId, batchId } });
  if (!count) {
    const err = new Error('That item is no longer in the Bin.');
    err.statusCode = 404;
    throw err;
  }
  await prisma.$transaction(async (tx) => {
    await permanentlyRemoveBatch(tx, companyId, batchId);
  });
  await invalidateDashboardCaches(companyId);
  return { deleted: true, batchId };
}

export async function emptyBin({ companyId }) {
  const batches = await prisma.binItem.findMany({
    where: { companyId },
    distinct: ['batchId'],
    select: { batchId: true },
  });
  for (const b of batches) {
    await prisma.$transaction(async (tx) => {
      await permanentlyRemoveBatch(tx, companyId, b.batchId);
    });
  }
  await invalidateDashboardCaches(companyId);
  return { batches: batches.length };
}

/**
 * Purge soft-deleted items older than retention.
 * @param {{ dryRun?: boolean, companyId?: string }} opts
 */
export async function purgeExpiredBinItems({ dryRun = false, companyId } = {}) {
  const cutoff = new Date();
  cutoff.setUTCDate(cutoff.getUTCDate() - retentionDays());

  const where = {
    deletedAt: { lt: cutoff },
    ...(companyId ? { companyId } : {}),
  };

  const expired = await prisma.binItem.findMany({
    where,
    distinct: ['batchId', 'companyId'],
    select: { batchId: true, companyId: true },
    take: 200,
  });

  if (dryRun) {
    return { dryRun: true, batches: expired.length, cutoff: cutoff.toISOString() };
  }

  let purged = 0;
  for (const row of expired) {
    await prisma.$transaction(async (tx) => {
      await permanentlyRemoveBatch(tx, row.companyId, row.batchId);
    });
    purged += 1;
    await invalidateDashboardCaches(row.companyId);
  }
  return { dryRun: false, batches: purged, cutoff: cutoff.toISOString() };
}
