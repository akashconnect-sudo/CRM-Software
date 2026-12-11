import prisma from '../../src/config/db.js';

let teamSeq = 0;

export async function createTeamFactory(companyId, overrides = {}) {
  teamSeq += 1;
  const team = await prisma.team.create({
    data: {
      companyId,
      name: overrides.name || `Test Team ${teamSeq}`,
    },
  });

  if (overrides.memberIds?.length) {
    await prisma.teamMember.createMany({
      data: overrides.memberIds.map((userId) => ({ teamId: team.id, userId })),
      skipDuplicates: true,
    });
  }

  return team;
}
