import { asyncHandler } from '../utils/asyncHandler.js';
import {
  listTeams,
  createTeam,
  addTeamMember,
  removeTeamMember,
  getAssignmentTeamId,
  setAssignmentTeamId,
} from '../services/teamService.js';
import { upsertSettings, getAssignmentMethod } from '../services/settingsService.js';
import { manualAssignLead, assignLeadsFewestOpen } from '../services/assignmentService.js';
import prisma from '../config/db.js';

export const getTeams = asyncHandler(async (req, res) => {
  const teams = await listTeams(req.companyId);
  const assignmentTeamId = await getAssignmentTeamId(req.companyId);
  const method = await getAssignmentMethod(req.companyId);
  res.json({
    success: true,
    data: { teams, assignmentTeamId, assignmentMethod: method },
  });
});

export const postTeam = asyncHandler(async (req, res) => {
  const team = await createTeam({ companyId: req.companyId, name: req.body?.name });
  res.status(201).json({ success: true, data: team, message: 'Team created' });
});

export const postTeamMember = asyncHandler(async (req, res) => {
  const teams = await addTeamMember({
    companyId: req.companyId,
    teamId: req.params.teamId,
    userId: req.body?.userId,
  });
  res.json({ success: true, data: teams, message: 'Member added' });
});

export const deleteTeamMember = asyncHandler(async (req, res) => {
  const teams = await removeTeamMember({
    companyId: req.companyId,
    teamId: req.params.teamId,
    userId: req.params.userId,
  });
  res.json({ success: true, data: teams, message: 'Member removed' });
});

export const putAssignmentTeam = asyncHandler(async (req, res) => {
  const teamId = req.body?.teamId || null;
  const auto = Boolean(req.body?.autoAssignToTeam);
  const saved = await setAssignmentTeamId(req.companyId, auto ? teamId : null);
  if (auto && req.body?.method) {
    const method = req.body.method === 'MANUAL' ? 'MANUAL' : 'ROUND_ROBIN';
    await upsertSettings(req.companyId, { lead_assignment_method: method });
  }
  res.json({
    success: true,
    data: { assignmentTeamId: saved },
    message: auto ? 'New leads will use this team' : 'Auto team assignment cleared',
  });
});

/**
 * Bulk assign waiting leads to selected members.
 * mode: ROUND_ROBIN | FEWEST_OPEN
 */
export const postAssignWaiting = asyncHandler(async (req, res) => {
  const { memberIds, mode = 'ROUND_ROBIN', teamId } = req.body || {};
  const ids = Array.isArray(memberIds) ? [...new Set(memberIds.filter(Boolean))] : [];
  if (!ids.length) {
    return res.status(400).json({ success: false, message: 'Pick at least one teammate' });
  }

  const members = await prisma.user.findMany({
    where: {
      companyId: req.companyId,
      id: { in: ids },
      status: 'ACTIVE',
      role: { in: ['SALES_EMPLOYEE', 'MANAGER'] },
    },
    select: { id: true, name: true },
  });
  if (!members.length) {
    return res.status(400).json({ success: false, message: 'No valid teammates selected' });
  }

  const waiting = await prisma.lead.findMany({
    where: { companyId: req.companyId, assignedToId: null, deletedAt: null },
    orderBy: { createdAt: 'asc' },
    take: 200,
    select: { id: true },
  });

  let assigned = 0;
  if (mode === 'FEWEST_OPEN') {
    assigned = await assignLeadsFewestOpen({
      companyId: req.companyId,
      leadIds: waiting.map((l) => l.id),
      memberIds: members.map((m) => m.id),
      assignedBy: req.user,
    });
  } else {
    for (const lead of waiting) {
      // Prefer team pool round-robin among selected members only
      const pick = members[assigned % members.length];
      await manualAssignLead(lead.id, pick.id, req.companyId, {
        assignedBy: { id: req.user.id, name: req.user.name, role: req.user.role },
      });
      assigned += 1;
    }
  }

  if (teamId && req.body?.autoAssignToTeam) {
    await setAssignmentTeamId(req.companyId, teamId);
    await upsertSettings(req.companyId, { lead_assignment_method: 'ROUND_ROBIN' });
  }

  res.json({
    success: true,
    message: assigned
      ? `${assigned} customer${assigned === 1 ? '' : 's'} assigned`
      : 'No waiting customers',
    data: { assigned },
  });
});
