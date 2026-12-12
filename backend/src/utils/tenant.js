import { canAccessAI } from './moduleAccess.js';

/** Attach company scope to Prisma where clauses */
export function withCompany(companyId, where = {}) {
  if (!companyId) {
    throw Object.assign(new Error('Company context required'), { statusCode: 403 });
  }
  return { ...where, companyId };
}

export function userSelectWithCompany() {
  return {
    id: true,
    companyId: true,
    email: true,
    name: true,
    phone: true,
    gender: true,
    designation: true,
    presenceStatus: true,
    role: true,
    department: true,
    ivrAgentId: true,
    ivrExtension: true,
    status: true,
    createdAt: true,
    company: {
      select: {
        id: true,
        name: true,
        plan: true,
        subscriptionStatus: true,
        paidAt: true,
        trialEndsAt: true,
        status: true,
        subscription: true,
        ivrIntegration: {
          select: {
            id: true,
            mode: true,
            provider: true,
            status: true,
            instanceId: true,
            lastSyncedAt: true,
            lastError: true,
          },
        },
      },
    },
  };
}

export function toSafeUser(user) {
  if (!user) return null;
  const rest = { ...user };
  const company = rest.company;
  delete rest.passwordHash;
  delete rest.oauthProvider;
  delete rest.oauthSubject;
  delete rest.company;
  const sub = company?.subscription;
  const modules = sub?.modules || (company?.plan === 'STARTER' ? ['LEADS'] : ['LEADS', 'IVR']);
  const companyForAi = company || { plan: rest.plan, subscription: sub };
  return {
    ...rest,
    companyName: company?.name,
    plan: company?.plan,
    subscriptionStatus: company?.subscriptionStatus,
    modules,
    tier: sub?.tier || company?.plan,
    billingCycleMonths: sub?.billingCycleMonths || 3,
    aiEntitled: canAccessAI(companyForAi),
    subscription: sub || null,
    ivrIntegration: company?.ivrIntegration || null,
    company,
  };
}
