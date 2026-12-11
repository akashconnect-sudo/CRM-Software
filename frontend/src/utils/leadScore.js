/** Phase 3 derived buy-likelihood score (0–99). No DB column. Deal value points wait until a value field exists. */

const STAGE_BASE = {
  NEW: 30,
  ASSIGNED: 35,
  CONTACTED: 40,
  INTERESTED: 65,
  FOLLOW_UP: 75,
  CONVERTED: 100,
  NOT_INTERESTED: 5,
  LOST: 0,
};

const FUNNEL_STAGES = ['NEW', 'ASSIGNED', 'CONTACTED', 'INTERESTED', 'FOLLOW_UP', 'CONVERTED'];

export function funnelStageKeys() {
  return FUNNEL_STAGES;
}

function dealValuePoints(lead) {
  const raw = lead?.dealValue ?? lead?.value ?? lead?.budget ?? null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return 0;
  // Scale lightly into 0–15 without inventing currency tiers.
  if (n >= 500000) return 15;
  if (n >= 100000) return 12;
  if (n >= 25000) return 8;
  if (n >= 5000) return 5;
  return 3;
}

function sourcePoints(source) {
  const s = String(source || '').toUpperCase();
  if (s === 'REFERRAL') return 10;
  if (s === 'WEBSITE' || s === 'WEB') return 5;
  return 0;
}

/**
 * @returns {{ score: number, tier: 'hot'|'warm'|'cold', label: string }}
 */
export function computeLeadScore(lead) {
  if (!lead) return { score: 0, tier: 'cold', label: 'Cold' };
  let score = STAGE_BASE[lead.status] ?? 30;
  score += dealValuePoints(lead);
  score += sourcePoints(lead.source);
  score = Math.max(0, Math.min(99, Math.round(score)));

  if (score >= 75) return { score, tier: 'hot', label: 'Hot' };
  if (score >= 50) return { score, tier: 'warm', label: 'Warm' };
  return { score, tier: 'cold', label: 'Cold' };
}

/** Pick open customer with highest score (excludes Converted / Not interested / Lost). */
export function pickBestNextCall(leads) {
  const open = (leads || []).filter(
    (l) => l && !['CONVERTED', 'NOT_INTERESTED', 'LOST'].includes(l.status)
  );
  if (!open.length) return null;
  let best = null;
  let bestScore = -1;
  for (const lead of open) {
    const { score } = computeLeadScore(lead);
    if (score > bestScore) {
      bestScore = score;
      best = lead;
    }
  }
  return best;
}
