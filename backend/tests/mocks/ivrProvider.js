/**
 * Mock IVR / calling provider — never places real calls.
 * Tests inject this via IVR_MOCK=1 or by importing helpers that record intents.
 */
const callIntents = [];

export function mockPlaceCall({ companyId, to, from, agentId, metadata } = {}) {
  const id = `mock-ivr-${Date.now()}-${callIntents.length + 1}`;
  const intent = {
    id,
    companyId: companyId || null,
    to: to || null,
    from: from || null,
    agentId: agentId || null,
    metadata: metadata || {},
    status: 'QUEUED',
    placedAt: new Date().toISOString(),
    realCall: false,
  };
  callIntents.push(intent);
  return { success: true, providerCallId: id, status: 'QUEUED' };
}

export function mockCompleteCall(providerCallId, overrides = {}) {
  const intent = callIntents.find((c) => c.id === providerCallId);
  if (!intent) return { success: false, message: 'Unknown mock call' };
  intent.status = overrides.status || 'COMPLETED';
  intent.completedAt = new Date().toISOString();
  intent.durationSeconds = overrides.durationSeconds ?? 30;
  return { success: true, ...intent };
}

export function getMockCalls() {
  return [...callIntents];
}

export function clearMockCalls() {
  callIntents.length = 0;
}

/** Build a fake Connect/IVR webhook payload for intake tests. */
export function buildMockIvrWebhookPayload({ companyId, phone, agentId } = {}) {
  return {
    companyId,
    customerPhone: phone || '9000000099',
    ivrAgentId: agentId || 'mock-agent-1',
    callStatus: 'ANSWERED',
    callType: 'INCOMING',
    durationSeconds: 45,
    externalCallId: `mock-ext-${Date.now()}`,
    provider: 'MOCK_IVR',
  };
}
