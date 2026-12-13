import prisma from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { cacheGetOrSet, cacheKey, invalidateDashboardCaches, TTL } from '../utils/cache.js';
import { getTeamMemberUserIds } from '../services/teamService.js';

async function resolveFollowUpOwnerFilter(req) {
  if (req.employeeScopeId) return { employeeId: req.employeeScopeId };

  const employeeId = String(req.query.employeeId || '').trim();
  if (employeeId) return { employeeId };

  const teamId = String(req.query.teamId || '').trim();
  if (!teamId) return {};

  try {
    const ids = await getTeamMemberUserIds(req.companyId, teamId);
    if (!ids.length) return { employeeId: '__none__' };
    if (ids.length === 1) return { employeeId: ids[0] };
    return { employeeId: { in: ids } };
  } catch {
    return { employeeId: '__none__' };
  }
}

function scheduledBoundsFromQuery(query = {}) {
  const fromDate = query.fromDate || query.from;
  const toDate = query.toDate || query.to;
  if (!fromDate && !toDate) return null;
  const scheduledAt = {};
  if (fromDate) {
    const from = new Date(fromDate);
    if (!String(fromDate).includes('T')) from.setHours(0, 0, 0, 0);
    scheduledAt.gte = from;
  }
  if (toDate) {
    const to = new Date(toDate);
    if (!String(toDate).includes('T')) to.setHours(23, 59, 59, 999);
    scheduledAt.lte = to;
  }
  return Object.keys(scheduledAt).length ? scheduledAt : null;
}

export const listFollowUps = asyncHandler(async (req, res) => {
  const { type } = req.query;
  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date(todayStart);
  todayEnd.setDate(todayEnd.getDate() + 1);

  const ownerWhere = await resolveFollowUpOwnerFilter(req);
  const where = {
    isCompleted: false,
    lead: { companyId: req.companyId },
    ...ownerWhere,
  };

  const rangeBounds = scheduledBoundsFromQuery(req.query);
  if (type === 'today') {
    where.scheduledAt = { gte: todayStart, lt: todayEnd };
  } else if (type === 'pending') {
    where.scheduledAt = { gte: now };
  } else if (type === 'missed') {
    where.scheduledAt = { lt: now };
  } else if (rangeBounds) {
    where.scheduledAt = rangeBounds;
  }

  const limitRaw = parseInt(req.query.limit || '0', 10);
  const take = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 200) : undefined;

  const followUps = await prisma.followUp.findMany({
    where,
    include: {
      lead: {
        select: {
          id: true,
          customerName: true,
          phone: true,
          status: true,
          source: true,
          leadNumber: true,
        },
      },
      employee: { select: { id: true, name: true } },
    },
    orderBy: { scheduledAt: 'asc' },
    ...(take ? { take } : {}),
  });

  res.json({ success: true, data: followUps });
});

export const completeFollowUp = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const existing = await prisma.followUp.findFirst({
    where: { id, lead: { companyId: req.companyId } },
  });
  if (!existing) {
    return res.status(404).json({ success: false, message: 'Follow-up not found' });
  }
  if (req.employeeScopeId && existing.employeeId !== req.employeeScopeId) {
    return res.status(403).json({ success: false, message: 'Access denied' });
  }
  const followUp = await prisma.followUp.update({
    where: { id },
    data: { isCompleted: true, completedAt: new Date() },
  });
  await invalidateDashboardCaches(req.companyId);
  res.json({ success: true, data: followUp });
});

export const followUpDashboard = asyncHandler(async (req, res) => {
  const scopeKey = req.employeeScopeId || 'all';
  const empKey = String(req.query.employeeId || '').slice(0, 36) || 'all';
  const teamKey = String(req.query.teamId || '').slice(0, 36) || 'all';
  const fromKey = String(req.query.fromDate || req.query.from || '').slice(0, 10) || 'open';
  const toKey = String(req.query.toDate || req.query.to || '').slice(0, 10) || 'open';

  const data = await cacheGetOrSet(
    cacheKey(req.companyId, 'followups', `${scopeKey}:${empKey}:${teamKey}:${fromKey}:${toKey}`),
    TTL.FOLLOWUPS,
    async () => {
      const ownerWhere = await resolveFollowUpOwnerFilter(req);
      const now = new Date();
      const todayStart = new Date(now);
      todayStart.setHours(0, 0, 0, 0);
      const todayEnd = new Date(todayStart);
      todayEnd.setDate(todayEnd.getDate() + 1);

      const baseWhere = {
        ...ownerWhere,
        lead: { companyId: req.companyId },
      };

      const [today, pending, missed, byEmployee] = await Promise.all([
        prisma.followUp.count({
          where: {
            ...baseWhere,
            isCompleted: false,
            scheduledAt: { gte: todayStart, lt: todayEnd },
          },
        }),
        prisma.followUp.count({
          where: { ...baseWhere, isCompleted: false, scheduledAt: { gte: now } },
        }),
        prisma.followUp.count({
          where: { ...baseWhere, isCompleted: false, scheduledAt: { lt: now } },
        }),
        req.employeeScopeId
          ? null
          : prisma.user.findMany({
              where: {
                companyId: req.companyId,
                role: 'SALES_EMPLOYEE',
                status: 'ACTIVE',
                ...(ownerWhere.employeeId && typeof ownerWhere.employeeId === 'string'
                  ? { id: ownerWhere.employeeId }
                  : ownerWhere.employeeId?.in
                    ? { id: { in: ownerWhere.employeeId.in } }
                    : {}),
              },
              select: {
                id: true,
                name: true,
                followUps: {
                  where: { isCompleted: false },
                  select: { id: true, scheduledAt: true },
                },
              },
            }),
      ]);

      return { today, pending, missed, byEmployee };
    }
  );

  res.json({ success: true, data });
});
