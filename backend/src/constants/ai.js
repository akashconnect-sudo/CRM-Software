/**
 * Pex AI product constants — single source for assistant name + CRM scope.
 * Tools that answer user questions must stay within this workspace-scoped surface.
 */

export const AI_ASSISTANT_NAME = 'Pex AI';

/** Domains Pex AI can explain or act on (company-scoped only). */
export const AI_CRM_SCOPE = [
  'leads',
  'customers',
  'calls',
  'call_logs',
  'meetings',
  'calendar',
  'follow_ups',
  'notes',
  'allocations',
  'employees',
  'teams',
  'reports',
  'pipeline',
  'campaigns',
  'interactions',
];

export const AI_DEFAULT_MODELS = {
  haiku: 'claude-haiku-5-5',
  sonnet: 'claude-sonnet-5-5',
};
