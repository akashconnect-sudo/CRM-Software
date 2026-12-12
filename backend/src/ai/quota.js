/**
 * Soft monthly credit quota for Pex AI (workspace-level).
 * Additive: uses WorkspaceSubscription.aiCredits* when columns exist.
 */
import prisma from '../config/db.js';
import { env } from '../config/env.js';
import { canAccessAI } from '../utils/moduleAccess.js';

function monthStartUtc(d = new Date()) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
}

export async function getAiQuotaSnapshot(companyId) {
  const company = await prisma.company.findUnique({
    where: { id: companyId },
    select: {
      plan: true,
      subscription: true,
    },
  });
  if (!company) return null;

  const entitled = canAccessAI(company);
  const sub = company.subscription;
  const monthly =
    sub?.aiCreditsMonthly > 0 ? sub.aiCreditsMonthly : Number(env.aiCreditsMonthlyDefault) || 500;
  const used = sub?.aiCreditsUsed || 0;
  const resetAt = sub?.aiCreditsResetAt || null;

  return {
    entitled,
    monthly,
    used,
    remaining: Math.max(0, monthly - used),
    resetAt,
    exhausted: entitled && used >= monthly,
  };
}

/** Soft gate — returns { ok, reason, quota }. Does not throw. */
export async function checkAiQuota(companyId) {
  const quota = await getAiQuotaSnapshot(companyId);
  if (!quota) return { ok: false, reason: 'COMPANY_NOT_FOUND', quota: null };
  if (!quota.entitled) return { ok: false, reason: 'AI_REQUIRED', quota };
  if (quota.exhausted) return { ok: false, reason: 'AI_QUOTA_EXCEEDED', quota };
  return { ok: true, reason: null, quota };
}

/**
 * Increment usage when AI tables/columns exist. Safe no-op on missing columns.
 */
export async function consumeAiCredits(companyId, credits = 1) {
  const amount = Math.max(1, Math.floor(Number(credits) || 1));
  const sub = await prisma.workspaceSubscription.findUnique({ where: { companyId } });
  if (!sub) return null;

  const now = new Date();
  const start = monthStartUtc(now);
  let used = sub.aiCreditsUsed || 0;
  let resetAt = sub.aiCreditsResetAt;

  if (!resetAt || new Date(resetAt) < start) {
    used = 0;
    resetAt = start;
  }

  const monthly =
    sub.aiCreditsMonthly > 0 ? sub.aiCreditsMonthly : Number(env.aiCreditsMonthlyDefault) || 500;

  const nextUsed = used + amount;
  try {
    const updated = await prisma.workspaceSubscription.update({
      where: { companyId },
      data: {
        aiCreditsUsed: nextUsed,
        aiCreditsResetAt: resetAt,
        aiCreditsMonthly: sub.aiCreditsMonthly > 0 ? sub.aiCreditsMonthly : monthly,
      },
    });

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    await prisma.aiUsageDaily.upsert({
      where: {
        companyId_usageDate: { companyId, usageDate: today },
      },
      create: {
        companyId,
        usageDate: today,
        messages: 1,
        creditsUsed: amount,
      },
      update: {
        messages: { increment: 1 },
        creditsUsed: { increment: amount },
      },
    });

    return {
      monthly: updated.aiCreditsMonthly,
      used: updated.aiCreditsUsed,
      remaining: Math.max(0, updated.aiCreditsMonthly - updated.aiCreditsUsed),
    };
  } catch (err) {
    // Columns/tables may not exist until migration — soft-fail.
    if (String(err?.message || '').includes('Unknown arg') || err?.code === 'P2022') {
      return null;
    }
    throw err;
  }
}
