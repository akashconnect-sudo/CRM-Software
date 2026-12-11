import prisma from '../../src/config/db.js';

export async function createFollowUpFactory({ leadId, employeeId, ...overrides }) {
  if (!leadId || !employeeId) {
    throw new Error('createFollowUpFactory requires leadId and employeeId');
  }
  const scheduledAt = overrides.scheduledAt || new Date(Date.now() + 24 * 60 * 60 * 1000);
  return prisma.followUp.create({
    data: {
      leadId,
      employeeId,
      scheduledAt,
      remarks: overrides.remarks || 'Test follow-up note',
      isCompleted: overrides.isCompleted ?? false,
      completedAt: overrides.completedAt ?? null,
      deletedAt: overrides.deletedAt ?? null,
      deletedById: overrides.deletedById ?? null,
      deleteBatchId: overrides.deleteBatchId ?? null,
    },
  });
}
