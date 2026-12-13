import prisma from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { cacheGetOrSet, cacheKey, TTL } from '../utils/cache.js';

/** Roles that appear in performance charts / detail (not Super Admin) */
const PERFORMANCE_ROLES = ['SALES_EMPLOYEE', 'MANAGER'];

/** Leads captured via ad platforms (not Excel / manual import). */
const AD_LEAD_SOURCES = ['GOOGLE_ADS', 'META_ADS'];

function dateFilter(query) {
  const filter = {};
  if (query.fromDate || query.toDate) {
    filter.createdAt = {};
    if (query.fromDate) filter.createdAt.gte = startOfDay(query.fromDate);
    if (query.toDate) filter.createdAt.lte = endOfDay(query.toDate);
  }
  return filter;
}

function startOfDay(value) {
  const d = new Date(value);
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfDay(value) {
  const d = new Date(value);
  d.setHours(23, 59, 59, 999);
  return d;
}

/** Optional CRM desk range from query (fromDate / toDate ISO or YYYY-MM-DD). */
function rangeBounds(query = {}) {
  if (!query.fromDate && !query.toDate) return null;
  return {
    from: query.fromDate ? startOfDay(query.fromDate) : null,
    to: query.toDate ? endOfDay(query.toDate) : null,
  };
}

function createdAtRange(bounds) {
  if (!bounds) return {};
  const createdAt = {};
  if (bounds.from) createdAt.gte = bounds.from;
  if (bounds.to) createdAt.lte = bounds.to;
  return Object.keys(createdAt).length ? { createdAt } : {};
}

function callTimeRange(bounds) {
  if (!bounds) return {};
  const callStartTime = {};
  if (bounds.from) callStartTime.gte = bounds.from;
  if (bounds.to) callStartTime.lte = bounds.to;
  return Object.keys(callStartTime).length ? { callStartTime } : {};
}

function scheduledRange(bounds, fallbackToday) {
  if (bounds) {
    const scheduledAt = {};
    if (bounds.from) scheduledAt.gte = bounds.from;
    if (bounds.to) scheduledAt.lte = bounds.to;
    return scheduledAt;
  }
  return { gte: fallbackToday.start, lt: fallbackToday.end };
}

function leadWhereForReq(req, extra = {}) {
  const where = { companyId: req.companyId, ...extra };
  if (req.employeeScopeId) where.assignedToId = req.employeeScopeId;
  return where;
}

export const dashboard = asyncHandler(async (req, res) => {
  const scopeId = req.employeeScopeId || 'all';
  const fromKey = req.query.fromDate ? String(req.query.fromDate).slice(0, 10) : 'open';
  const toKey = req.query.toDate ? String(req.query.toDate).slice(0, 10) : 'open';
  const empKey = req.query.employeeId ? String(req.query.employeeId).slice(0, 36) : 'all';
  const teamKey = req.query.teamId ? String(req.query.teamId).slice(0, 36) : 'all';
  const data = await cacheGetOrSet(
    cacheKey(req.companyId, 'dashboard', `${scopeId}:${fromKey}:${toKey}:${empKey}:${teamKey}`),
    TTL.DASHBOARD,
    () => loadDashboardData(req)
  );
  res.json({ success: true, data });
});

async function resolveDeskAssigneeIds(req) {
  if (req.employeeScopeId) return [req.employeeScopeId];
  const employeeId = String(req.query.employeeId || '').trim();
  if (employeeId) return [employeeId];
  const teamId = String(req.query.teamId || '').trim();
  if (!teamId) return null;
  try {
    const { getTeamMemberUserIds } = await import('../services/teamService.js');
    const ids = await getTeamMemberUserIds(req.companyId, teamId);
    return Array.isArray(ids) && ids.length ? ids : [];
  } catch {
    return [];
  }
}

function emptyDashboardPayload(scopeId) {
  return {
    totalLeads: 0,
    newLeads: 0,
    convertedLeads: 0,
    lostLeads: 0,
    todayFollowUps: 0,
    totalCalls: 0,
    answeredCalls: 0,
    missedCalls: 0,
    conversionRate: 0,
    sourceBreakdown: [],
    campaignBreakdown: [],
    nonCampaignLeadsCount: 0,
    employeePerformance: [],
    myPendingLeads: 0,
    myAssignedLeads: scopeId ? 0 : undefined,
    statusBreakdown: [],
    leadsLast7Days: [],
    callBreakdown: [],
  };
}

async function loadDashboardData(req) {
  const scopeId = req.employeeScopeId;
  const bounds = rangeBounds(req.query);
  const assigneeIds = await resolveDeskAssigneeIds(req);
  // Empty team / stale id → no Prisma `in: []` crash; return zeros.
  if (Array.isArray(assigneeIds) && assigneeIds.length === 0) {
    return emptyDashboardPayload(scopeId);
  }
  const assigneeWhere =
    assigneeIds == null
      ? {}
      : assigneeIds.length === 1
        ? { assignedToId: assigneeIds[0] }
        : { assignedToId: { in: assigneeIds } };
  const callOwnerWhere =
    assigneeIds == null
      ? {}
      : assigneeIds.length === 1
        ? { employeeId: assigneeIds[0] }
        : { employeeId: { in: assigneeIds } };
  const leadWhere = { ...leadWhereForReq(req), ...createdAtRange(bounds), ...assigneeWhere };
  const callWhere = { companyId: req.companyId, ...callTimeRange(bounds), ...callOwnerWhere };

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const fuSchedule = scheduledRange(bounds, { start: today, end: tomorrow });

  const [
    totalLeads,
    newLeads,
    convertedLeads,
    lostLeads,
    todayFollowUps,
    totalCalls,
    answeredCalls,
    missedCalls,
    sourceBreakdown,
    campaignBreakdown,
    nonCampaignLeadsCount,
    employeePerformance,
    myPendingLeads,
    statusBreakdown,
    leadsLast7Days,
  ] = await Promise.all([
    prisma.lead.count({ where: leadWhere }),
    prisma.lead.count({ where: { ...leadWhere, status: 'NEW' } }),
    prisma.lead.count({ where: { ...leadWhere, status: 'CONVERTED' } }),
    prisma.lead.count({ where: { ...leadWhere, status: 'LOST' } }),
    prisma.followUp.count({
      where: {
        ...(assigneeIds == null
          ? scopeId
            ? { employeeId: scopeId }
            : {}
          : assigneeIds.length === 1
            ? { employeeId: assigneeIds[0] }
            : { employeeId: { in: assigneeIds } }),
        lead: { companyId: req.companyId },
        scheduledAt: fuSchedule,
        isCompleted: false,
      },
    }),
    scopeId ? Promise.resolve(0) : prisma.callLog.count({ where: callWhere }),
    scopeId
      ? Promise.resolve(0)
      : prisma.callLog.count({ where: { ...callWhere, callStatus: 'ANSWERED' } }),
    scopeId
      ? Promise.resolve(0)
      : prisma.callLog.count({ where: { ...callWhere, callStatus: 'MISSED' } }),
    prisma.lead.groupBy({ by: ['source'], where: leadWhere, _count: true }),
    prisma.lead.groupBy({
      by: ['campaignName'],
      where: {
        ...leadWhere,
        source: { in: AD_LEAD_SOURCES },
        campaignName: { not: null },
      },
      _count: true,
    }),
    prisma.lead.count({
      where: { ...leadWhere, source: 'MANUAL' },
    }),
    scopeId
      ? null
      : prisma.user.findMany({
          where: { companyId: req.companyId, role: { in: PERFORMANCE_ROLES } },
          select: {
            id: true,
            name: true,
            _count: {
              select: {
                assignedLeads: true,
                callLogs: true,
              },
            },
          },
          orderBy: { name: 'asc' },
        }),
    scopeId
      ? prisma.lead.count({
          where: {
            companyId: req.companyId,
            assignedToId: scopeId,
            status: { in: ['ASSIGNED', 'CONTACTED', 'INTERESTED', 'FOLLOW_UP'] },
            ...createdAtRange(bounds),
          },
        })
      : null,
    prisma.lead.groupBy({ by: ['status'], where: leadWhere, _count: true }),
    (async () => {
      const dayRanges = [];
      if (bounds?.from && bounds?.to) {
        const cursor = new Date(bounds.from);
        cursor.setHours(0, 0, 0, 0);
        const end = new Date(bounds.to);
        end.setHours(0, 0, 0, 0);
        let guard = 0;
        while (cursor <= end && guard < 31) {
          const d = new Date(cursor);
          const next = new Date(d);
          next.setDate(next.getDate() + 1);
          dayRanges.push({ d, next });
          cursor.setDate(cursor.getDate() + 1);
          guard += 1;
        }
      } else {
        for (let i = 6; i >= 0; i -= 1) {
          const d = new Date();
          d.setHours(0, 0, 0, 0);
          d.setDate(d.getDate() - i);
          const next = new Date(d);
          next.setDate(next.getDate() + 1);
          dayRanges.push({ d, next });
        }
      }
      // Chunk day counts — avoid 7–31 parallel queries starving the pool under load.
      const counts = [];
      const chunk = 4;
      for (let i = 0; i < dayRanges.length; i += chunk) {
        const slice = dayRanges.slice(i, i + chunk);
        const part = await Promise.all(
          slice.map(({ d, next }) =>
            prisma.lead.count({
              where: {
                ...leadWhere,
                createdAt: { gte: d, lt: next },
              },
            })
          )
        );
        counts.push(...part);
      }
      return dayRanges.map(({ d }, idx) => ({
        date: d.toISOString().slice(0, 10),
        label: d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' }),
        count: counts[idx],
      }));
    })(),
  ]);

  const conversionRate =
    totalLeads > 0 ? Math.round((convertedLeads / totalLeads) * 10000) / 100 : 0;

  return {
    totalLeads,
    newLeads,
    convertedLeads,
    lostLeads,
    todayFollowUps,
    totalCalls,
    answeredCalls,
    missedCalls,
    conversionRate,
    sourceBreakdown: sourceBreakdown.map((s) => ({ source: s.source, count: s._count })),
    campaignBreakdown: campaignBreakdown
      .filter((c) => c.campaignName)
      .map((c) => ({ campaign: c.campaignName, count: c._count })),
    nonCampaignLeadsCount,
    employeePerformance: employeePerformance?.map((e) => ({
      id: e.id,
      name: e.name,
      leads: e._count.assignedLeads,
      calls: e._count.callLogs,
    })),
    myPendingLeads,
    myAssignedLeads: scopeId ? totalLeads : undefined,
    statusBreakdown: statusBreakdown.map((s) => ({ status: s.status, count: s._count })),
    leadsLast7Days,
    callBreakdown: [
      { name: 'Answered', value: answeredCalls, key: 'ANSWERED' },
      { name: 'Missed', value: missedCalls, key: 'MISSED' },
      { name: 'Other', value: Math.max(0, totalCalls - answeredCalls - missedCalls), key: 'OTHER' },
    ].filter((c) => c.value > 0 || !scopeId),
  };
}

export const employeeReport = asyncHandler(async (req, res) => {
  const dateF = dateFilter(req.query);
  const employees = await prisma.user.findMany({
    where: {
      companyId: req.companyId,
      role: { in: ['SALES_EMPLOYEE', 'MANAGER'] },
      ...(req.query.employeeId ? { id: req.query.employeeId } : {}),
    },
    select: {
      id: true,
      name: true,
      email: true,
      status: true,
      assignedLeads: {
        where: dateF,
        select: {
          id: true,
          customerName: true,
          phone: true,
          status: true,
          source: true,
          createdAt: true,
        },
      },
      callLogs: {
        where:
          req.query.fromDate || req.query.toDate
            ? {
                callStartTime: {
                  ...(req.query.fromDate ? { gte: startOfDay(req.query.fromDate) } : {}),
                  ...(req.query.toDate ? { lte: endOfDay(req.query.toDate) } : {}),
                },
              }
            : {},
        select: { id: true, callStatus: true, durationSeconds: true, recordingUrl: true },
      },
    },
  });

  res.json({ success: true, data: employees });
});

export const callReport = asyncHandler(async (req, res) => {
  const where = { companyId: req.companyId };
  if (req.employeeScopeId) where.employeeId = req.employeeScopeId;
  if (req.query.employeeId) where.employeeId = req.query.employeeId;
  if (req.query.fromDate || req.query.toDate) {
    where.callStartTime = {};
    if (req.query.fromDate) where.callStartTime.gte = startOfDay(req.query.fromDate);
    if (req.query.toDate) where.callStartTime.lte = endOfDay(req.query.toDate);
  }

  const calls = await prisma.callLog.findMany({
    where,
    include: {
      employee: { select: { id: true, name: true } },
      lead: { select: { id: true, customerName: true, source: true } },
    },
    orderBy: { callStartTime: 'desc' },
  });

  res.json({ success: true, data: calls });
});

export const campaignReport = asyncHandler(async (req, res) => {
  const where = { companyId: req.companyId, ...dateFilter(req.query) };
  if (req.query.source) {
    where.source = req.query.source;
  } else {
    where.source = { in: AD_LEAD_SOURCES };
  }

  const campaigns = await prisma.lead.groupBy({
    by: ['campaignName', 'source'],
    where: { ...where, campaignName: { not: null } },
    _count: true,
  });

  res.json({
    success: true,
    data: campaigns.map((c) => ({
      campaign: c.campaignName,
      source: c.source,
      count: c._count,
    })),
  });
});

export const conversionReport = asyncHandler(async (req, res) => {
  const where = { companyId: req.companyId, ...dateFilter(req.query) };
  if (req.query.source) where.source = req.query.source;
  if (req.employeeScopeId) where.assignedToId = req.employeeScopeId;
  if (req.query.employeeId) where.assignedToId = req.query.employeeId;

  const byStatus = await prisma.lead.groupBy({
    by: ['status'],
    where,
    _count: true,
  });

  const total = byStatus.reduce((s, x) => s + x._count, 0);
  const converted = byStatus.find((x) => x.status === 'CONVERTED')?._count || 0;

  res.json({
    success: true,
    data: {
      byStatus: byStatus.map((s) => ({ status: s.status, count: s._count })),
      total,
      converted,
      conversionRate: total > 0 ? Math.round((converted / total) * 10000) / 100 : 0,
    },
  });
});

/** Export helper - returns CSV string */
export const exportCsv = (rows, headers) => {
  const lines = [headers.join(',')];
  for (const row of rows) {
    lines.push(headers.map((h) => `"${String(row[h] ?? '').replace(/"/g, '""')}"`).join(','));
  }
  return lines.join('\n');
};

function parseDayRange(dateStr) {
  const day = dateStr ? new Date(`${dateStr}T00:00:00`) : new Date();
  day.setHours(0, 0, 0, 0);
  const dayEnd = new Date(day);
  dayEnd.setDate(dayEnd.getDate() + 1);
  return { day, dayEnd };
}

function parseMonthRange(monthStr) {
  const [y, m] = (monthStr || '').split('-').map(Number);
  const start =
    monthStr && y && m
      ? new Date(y, m - 1, 1)
      : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
  return {
    start,
    end,
    label: `${start.toLocaleString('en', { month: 'long' })} ${start.getFullYear()}`,
  };
}

function summarizeLeads(leads) {
  const completed = leads.filter((l) => l.status === 'CONVERTED').length;
  const lost = leads.filter((l) => ['NOT_INTERESTED', 'LOST'].includes(l.status)).length;
  const incomplete = leads.filter(
    (l) => !['CONVERTED', 'NOT_INTERESTED', 'LOST'].includes(l.status)
  ).length;
  return { total: leads.length, completed, incomplete, lost };
}

function summarizeCalls(calls) {
  const answered = calls.filter((c) => c.callStatus === 'ANSWERED');
  const talkSeconds = answered.reduce((sum, c) => sum + (Number(c.durationSeconds) || 0), 0);
  return {
    total: calls.length,
    received: answered.length,
    missed: calls.filter((c) => c.callStatus === 'MISSED' || c.callType === 'MISSED').length,
    rejected: calls.filter((c) => ['FAILED', 'BUSY'].includes(c.callStatus)).length,
    outgoing: calls.filter((c) => c.callType === 'OUTGOING').length,
    incoming: calls.filter((c) => c.callType === 'INCOMING').length,
    talkSeconds,
  };
}

/** Detailed daily + monthly performance for one employee */
export const employeePerformanceDetail = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (req.employeeScopeId && req.employeeScopeId !== id) {
    return res.status(403).json({ success: false, message: 'Access denied' });
  }

  const employee = await prisma.user.findFirst({
    where: { id, companyId: req.companyId, status: 'ACTIVE' },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      department: true,
      phone: true,
      presenceStatus: true,
      status: true,
      designation: true,
    },
  });
  if (!employee) {
    return res.status(404).json({ success: false, message: 'Employee not found' });
  }

  const { day, dayEnd } = parseDayRange(req.query.date);
  const { start: monthStart, end: monthEnd, label: monthLabel } = parseMonthRange(req.query.month);

  const leadDayWhere = {
    companyId: req.companyId,
    assignedToId: id,
    OR: [{ createdAt: { gte: day, lt: dayEnd } }, { updatedAt: { gte: day, lt: dayEnd } }],
  };

  const leadMonthWhere = {
    companyId: req.companyId,
    assignedToId: id,
    OR: [
      { createdAt: { gte: monthStart, lt: monthEnd } },
      { updatedAt: { gte: monthStart, lt: monthEnd } },
    ],
  };

  const [
    dailyLeads,
    dailyCalls,
    monthlyLeads,
    monthlyCalls,
    followUpsMonth,
    followUpsTodayPending,
    followUpsMissed,
    openLeadsCount,
  ] = await Promise.all([
    prisma.lead.findMany({
      where: leadDayWhere,
      select: {
        id: true,
        customerName: true,
        phone: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { updatedAt: 'desc' },
    }),
    prisma.callLog.findMany({
      where: { companyId: req.companyId, employeeId: id, callStartTime: { gte: day, lt: dayEnd } },
      select: {
        id: true,
        callType: true,
        callStatus: true,
        durationSeconds: true,
        callStartTime: true,
        customerPhone: true,
        lead: { select: { id: true, customerName: true } },
      },
      orderBy: { callStartTime: 'desc' },
    }),
    prisma.lead.findMany({
      where: leadMonthWhere,
      select: { id: true, status: true, createdAt: true },
    }),
    prisma.callLog.findMany({
      where: {
        companyId: req.companyId,
        employeeId: id,
        callStartTime: { gte: monthStart, lt: monthEnd },
      },
      select: { callStatus: true, callType: true, durationSeconds: true },
    }),
    prisma.followUp.findMany({
      where: {
        employeeId: id,
        lead: { companyId: req.companyId },
        scheduledAt: { gte: monthStart, lt: monthEnd },
      },
      select: { isCompleted: true },
    }),
    prisma.followUp.count({
      where: {
        employeeId: id,
        lead: { companyId: req.companyId },
        scheduledAt: { gte: day, lt: dayEnd },
        isCompleted: false,
      },
    }),
    prisma.followUp.count({
      where: {
        employeeId: id,
        lead: { companyId: req.companyId },
        scheduledAt: { lt: day },
        isCompleted: false,
      },
    }),
    prisma.lead.count({
      where: {
        companyId: req.companyId,
        assignedToId: id,
        deletedAt: null,
        status: { notIn: ['CONVERTED', 'NOT_INTERESTED', 'LOST'] },
      },
    }),
  ]);

  const dailyLeadStats = summarizeLeads(dailyLeads);
  const dailyCallStats = summarizeCalls(dailyCalls);
  const monthlyLeadStats = summarizeLeads(monthlyLeads);
  const monthlyCallStats = summarizeCalls(monthlyCalls);

  const followUpsDone = followUpsMonth.filter((f) => f.isCompleted).length;
  const followUpsPending = followUpsMonth.length - followUpsDone;

  const leadsByStatus = await prisma.lead.groupBy({
    by: ['status'],
    where: {
      companyId: req.companyId,
      assignedToId: id,
      createdAt: { gte: monthStart, lt: monthEnd },
    },
    _count: true,
  });

  res.json({
    success: true,
    data: {
      employee,
      selectedDate: day.toISOString().slice(0, 10),
      daily: {
        leads: dailyLeadStats,
        calls: dailyCallStats,
        followUps: {
          pendingToday: followUpsTodayPending,
          missed: followUpsMissed,
          remaining: followUpsTodayPending + followUpsMissed,
        },
        openLeads: openLeadsCount,
        leadList: dailyLeads,
        callList: dailyCalls,
      },
      monthly: {
        monthLabel,
        monthKey: `${monthStart.getFullYear()}-${String(monthStart.getMonth() + 1).padStart(2, '0')}`,
        leads: monthlyLeadStats,
        calls: monthlyCallStats,
        followUps: {
          total: followUpsMonth.length,
          completed: followUpsDone,
          pending: followUpsPending,
        },
        conversionRate:
          monthlyLeadStats.total > 0
            ? Math.round((monthlyLeadStats.completed / monthlyLeadStats.total) * 10000) / 100
            : 0,
        leadsByStatus: leadsByStatus.map((r) => ({ status: r.status, count: r._count })),
      },
    },
  });
});

/**
 * Team (or one member in a team) pulse for Super Admin / Manager dashboard filter.
 * Query: date=YYYY-MM-DD, employeeId=optional (omit = entire team aggregate).
 */
export const teamPerformanceDetail = asyncHandler(async (req, res) => {
  const { teamId } = req.params;
  const employeeId = String(req.query.employeeId || '').trim() || null;

  const team = await prisma.team.findFirst({
    where: { id: teamId, companyId: req.companyId },
    select: {
      id: true,
      name: true,
      members: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              designation: true,
              presenceStatus: true,
              status: true,
            },
          },
        },
      },
    },
  });
  if (!team) {
    return res.status(404).json({ success: false, message: 'Team not found' });
  }

  const activeMembers = team.members.map((m) => m.user).filter((u) => u && u.status === 'ACTIVE');

  if (employeeId && !activeMembers.some((m) => m.id === employeeId)) {
    return res.status(404).json({ success: false, message: 'Employee is not in this team' });
  }

  const memberIds = employeeId ? [employeeId] : activeMembers.map((m) => m.id);
  const { day, dayEnd } = parseDayRange(req.query.date);

  if (!memberIds.length) {
    return res.json({
      success: true,
      data: {
        team: { id: team.id, name: team.name },
        scope: employeeId ? 'employee' : 'team',
        employee: null,
        members: [],
        selectedDate: day.toISOString().slice(0, 10),
        daily: {
          calls: {
            total: 0,
            received: 0,
            missed: 0,
            rejected: 0,
            outgoing: 0,
            incoming: 0,
            talkSeconds: 0,
          },
          followUps: { pendingToday: 0, missed: 0, remaining: 0 },
          openLeads: 0,
          presence: { available: 0, onCall: 0, away: 0 },
        },
      },
    });
  }

  const [dailyCalls, followUpsTodayPending, followUpsMissed, openLeadsCount] = await Promise.all([
    prisma.callLog.findMany({
      where: {
        companyId: req.companyId,
        employeeId: { in: memberIds },
        callStartTime: { gte: day, lt: dayEnd },
      },
      select: {
        employeeId: true,
        callType: true,
        callStatus: true,
        durationSeconds: true,
      },
    }),
    prisma.followUp.count({
      where: {
        employeeId: { in: memberIds },
        lead: { companyId: req.companyId },
        scheduledAt: { gte: day, lt: dayEnd },
        isCompleted: false,
      },
    }),
    prisma.followUp.count({
      where: {
        employeeId: { in: memberIds },
        lead: { companyId: req.companyId },
        scheduledAt: { lt: day },
        isCompleted: false,
      },
    }),
    prisma.lead.count({
      where: {
        companyId: req.companyId,
        assignedToId: { in: memberIds },
        deletedAt: null,
        status: { notIn: ['CONVERTED', 'NOT_INTERESTED', 'LOST'] },
      },
    }),
  ]);

  const callStats = summarizeCalls(dailyCalls);
  const scopedMembers = employeeId
    ? activeMembers.filter((m) => m.id === employeeId)
    : activeMembers;

  const presence = { available: 0, onCall: 0, away: 0 };
  for (const m of scopedMembers) {
    if (m.presenceStatus === 'ON_CALL') presence.onCall += 1;
    else if (m.presenceStatus === 'AWAY') presence.away += 1;
    else presence.available += 1;
  }

  const employee = employeeId ? scopedMembers[0] || null : null;

  res.json({
    success: true,
    data: {
      team: { id: team.id, name: team.name },
      scope: employeeId ? 'employee' : 'team',
      employee,
      members: scopedMembers.map((m) => ({
        id: m.id,
        name: m.name,
        role: m.role,
        presenceStatus: m.presenceStatus,
        designation: m.designation,
      })),
      selectedDate: day.toISOString().slice(0, 10),
      daily: {
        calls: callStats,
        followUps: {
          pendingToday: followUpsTodayPending,
          missed: followUpsMissed,
          remaining: followUpsTodayPending + followUpsMissed,
        },
        openLeads: openLeadsCount,
        presence,
      },
    },
  });
});

export const exportEmployeeReport = asyncHandler(async (req, res) => {
  const employees = await prisma.user.findMany({
    where: { companyId: req.companyId, role: { in: PERFORMANCE_ROLES } },
    include: { _count: { select: { assignedLeads: true, callLogs: true } } },
  });
  const rows = employees.map((e) => ({
    name: e.name,
    email: e.email,
    leads: e._count.assignedLeads,
    calls: e._count.callLogs,
    status: e.status,
  }));
  const csv = exportCsv(rows, ['name', 'email', 'leads', 'calls', 'status']);
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename=employee-report.csv');
  res.send(csv);
});
