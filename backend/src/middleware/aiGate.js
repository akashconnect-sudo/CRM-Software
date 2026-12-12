import { canAccessAI, canAccessTierFeature } from '../utils/moduleAccess.js';
import { AI_ASSISTANT_NAME } from '../constants/ai.js';

/** Require Pex AI entitlement (AI module, or legacy Combo 6/12). */
export const requireAIAccess = (req, res, next) => {
  const company = req.user?.company;
  if (!company) {
    return res.status(403).json({ success: false, message: 'Company context required' });
  }
  if (!canAccessAI(company)) {
    return res.status(403).json({
      success: false,
      message: `${AI_ASSISTANT_NAME} is locked. Unlock it under Settings → Plan → ${AI_ASSISTANT_NAME}.`,
      code: 'AI_REQUIRED',
      feature: 'ai',
      unlockPath: '/settings?unlock=ai#plan-pex-ai',
    });
  }
  next();
};

/** Soft check used by background enqueue (never throws to callers). */
export function companyHasAI(company) {
  try {
    return canAccessAI(company);
  } catch {
    return false;
  }
}

export function companyHasFeature(company, feature) {
  return canAccessTierFeature(company, feature);
}
