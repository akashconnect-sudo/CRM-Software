/**
 * Message templates are stored client-side today.
 * Factory returns plain objects for unit/E2E helpers (never real customer copy).
 */
let tplSeq = 0;

export function createTemplateFactory(overrides = {}) {
  tplSeq += 1;
  const channel = overrides.channel || 'email';
  return {
    id: overrides.id || `${channel}-test-${tplSeq}`,
    channel,
    name: overrides.name || `Test ${channel} template ${tplSeq}`,
    body:
      overrides.body ||
      'Hello {{name}}, this is a Pexbit CRM test template. Contact infopexbit@gmail.com if needed.',
    subject: overrides.subject || (channel === 'email' ? 'Test email from Pexbit CRM' : undefined),
  };
}
