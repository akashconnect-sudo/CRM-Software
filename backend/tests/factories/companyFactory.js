import { createCompany } from '../../src/services/companyService.js';

let companySeq = 0;

/**
 * Creates a test company with trial subscription + default settings.
 * @param {object} [overrides]
 */
export async function createCompanyFactory(overrides = {}) {
  companySeq += 1;
  const n = companySeq;
  return createCompany({
    name: overrides.name || `Test Company ${n}`,
    plan: overrides.plan || 'STARTER',
    modules: overrides.modules || ['LEADS'],
    tier: overrides.tier || overrides.plan || 'STARTER',
    billingCycleMonths: overrides.billingCycleMonths || 3,
    seatCount: overrides.seatCount ?? 10,
    contactEmail: overrides.contactEmail || `company${n}@pexbit.test`,
    contactPhone: overrides.contactPhone || `900001${String(n).padStart(4, '0')}`.slice(0, 10),
    ...overrides,
  });
}
