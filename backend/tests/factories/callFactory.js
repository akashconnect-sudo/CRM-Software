import prisma from '../../src/config/db.js';
import { nextTestPhone } from './phone.js';

export async function createCallFactory(companyId, overrides = {}) {
  const start = overrides.callStartTime || new Date();
  return prisma.callLog.create({
    data: {
      companyId,
      leadId: overrides.leadId ?? null,
      employeeId: overrides.employeeId ?? null,
      customerPhone: overrides.customerPhone || nextTestPhone(),
      callType: overrides.callType || 'OUTGOING',
      callStatus: overrides.callStatus || 'ANSWERED',
      callStartTime: start,
      callEndTime: overrides.callEndTime || new Date(start.getTime() + 60_000),
      durationSeconds: overrides.durationSeconds ?? 60,
      notes: overrides.notes || 'Test call log',
      provider: overrides.provider || 'MOCK_IVR',
      sourceMode: overrides.sourceMode || 'EXTERNAL_IVR',
      externalCallId: overrides.externalCallId || `mock-call-${Date.now()}`,
      isLinked: overrides.isLinked ?? true,
    },
  });
}
