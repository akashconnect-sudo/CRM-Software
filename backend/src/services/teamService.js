import prisma from '../config/db.js';
import { getSetting, upsertSettings } from './settingsService.js';

const OPEN_STATUSES = ['NEW', 'ASSIGNED', 'CONTACTED', 'INTERESTED', 'FOLLOW_UP'];

export async function listTeams(companyId) {
  const teams = await prisma.team.findMany({
    where: { companyId },
    orderBy: { createdAt: 'asc' },
    include: {
      members: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              designation: true,
              gender: true,
              presenceStatus: true,
              status: true,
            },
          },
        },
      },
    },
  });

  const userIds = teams.flatMap((t) => t.members.map((m) => m.userId));
  const openMap = await workloadByUser(companyId, userIds);

  return teams.map((t) => ({
    id: t.id,
    name: t.name,
    createdAt: t.createdAt,
    members: t.members
      .filter((m) => m.user)
      .map((m) => {
        const { ...user } = m.user;
        return {
          membershipId: m.id,
          ...user,
          openLeadCount: openMap.get(m.userId) ?? 0,
        };
      }),
  }));
}

export async function createTeam({ companyId, name }) {
  const trimmed = String(name || '').trim();
  if (!trimmed) {
    const err = new Error('Team name is required');
    err.statusCode = 400;
    throw err;
  }
  return prisma.team.create({
    data: { companyId, name: trimmed },
  });
}

export async function addTeamMember({ companyId, teamId, userId }) {
  const team = await prisma.team.findFirst({ where: { id: teamId, companyId } });
  if (!team) {
    const err = new Error('Team not found');
    err.statusCode = 404;
    throw err;
  }
  const user = await prisma.user.findFirst({
    where: { id: userId, companyId, status: 'ACTIVE' },
  });
  if (!user) {
    const err = new Error('Team member not found');
    err.statusCode = 404;
    throw err;
  }
  try {
    await prisma.teamMember.create({ data: { teamId, userId } });
  } catch (e) {
    if (e?.code === 'P2002') {
      const err = new Error('Already in this team');
      err.statusCode = 409;
      throw err;
    }
    throw e;
  }
  return listTeams(companyId);
}

export async function removeTeamMember({ companyId, teamId, userId }) {
  const team = await prisma.team.findFirst({ where: { id: teamId, companyId } });
  if (!team) {
    const err = new Error('Team not found');
    err.statusCode = 404;
    throw err;
  }
  await prisma.teamMember.deleteMany({ where: { teamId, userId } });
  return listTeams(companyId);
}

export async function getAssignmentTeamId(companyId) {
  const v = await getSetting(companyId, 'lead_assignment_team_id');
  return v || null;
}

export async function setAssignmentTeamId(companyId, teamId) {
  if (!teamId) {
    await upsertSettings(companyId, { lead_assignment_team_id: '' });
    return null;
  }
  const team = await prisma.team.findFirst({ where: { id: teamId, companyId } });
  if (!team) {
    const err = new Error('Team not found');
    err.statusCode = 404;
    throw err;
  }
  await upsertSettings(companyId, { lead_assignment_team_id: teamId });
  return teamId;
}

export async function getTeamMemberUserIds(companyId, teamId) {
  const team = await prisma.team.findFirst({
    where: { id: teamId, companyId },
    include: { members: { select: { userId: true } } },
  });
  if (!team) return [];
  return team.members.map((m) => m.userId);
}

/** Open-lead counts for workload UI. */
export async function workloadByUser(companyId, userIds) {
  const ids = [...new Set((userIds || []).filter(Boolean))];
  if (!ids.length) return new Map();
  const rows = await prisma.lead.groupBy({
    by: ['assignedToId'],
    where: {
      companyId,
      assignedToId: { in: ids },
      deletedAt: null,
      status: { in: OPEN_STATUSES },
    },
    _count: true,
  });
  const map = new Map(ids.map((id) => [id, 0]));
  for (const r of rows) {
    if (r.assignedToId) map.set(r.assignedToId, r._count);
  }
  return map;
}
