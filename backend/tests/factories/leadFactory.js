import prisma from '../../src/config/db.js';
import { nextTestPhone } from './phone.js';

let leadSeq = 0;

export async function createLeadFactory(companyId, overrides = {}) {
  leadSeq += 1;
  const n = leadSeq;

  // Include Bin (soft-deleted) so factory SNOs stay unique per company.
  const [live, binned] = await Promise.all([
    prisma.lead.findFirst({
      where: { companyId, deletedAt: null },
      orderBy: { leadNumber: 'desc' },
      select: { leadNumber: true },
    }),
    prisma.lead.findFirst({
      where: { companyId, deletedAt: { not: null } },
      orderBy: { leadNumber: 'desc' },
      select: { leadNumber: true },
    }),
  ]);
  const maxNum = Math.max(live?.leadNumber ?? 0, binned?.leadNumber ?? 0);
  const leadNumber = overrides.leadNumber ?? (maxNum > 0 ? maxNum + 1 : n);

  return prisma.lead.create({
    data: {
      companyId,
      leadNumber,
      customerName: overrides.customerName || `Test Customer ${n}`,
      phone: overrides.phone || nextTestPhone(),
      email: overrides.email || `customer${n}@pexbit.test`,
      city: overrides.city || 'Test City',
      requirement: overrides.requirement || 'Test requirement',
      source: overrides.source || 'MANUAL',
      status: overrides.status || 'NEW',
      assignedToId: overrides.assignedToId ?? null,
      remarks: overrides.remarks || null,
      campaignName: overrides.campaignName || null,
      deletedAt: overrides.deletedAt ?? null,
      deletedById: overrides.deletedById ?? null,
      deleteBatchId: overrides.deleteBatchId ?? null,
    },
  });
}
