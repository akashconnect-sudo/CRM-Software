import { asyncHandler } from '../utils/asyncHandler.js';
import {
  getOrganizationSettings,
  upsertOrganizationSettings,
  resetOrganizationSettings,
} from '../services/organizationSettingsService.js';

/** Any authenticated user in the company — used after login to theme the app. */
export const getOrgSettings = asyncHandler(async (req, res) => {
  const data = await getOrganizationSettings(req.companyId);
  res.json({ success: true, data });
});

/** SUPER_ADMIN only — edit per-org customization. */
export const updateOrgSettings = asyncHandler(async (req, res) => {
  const data = await upsertOrganizationSettings(req.companyId, req.body || {});
  res.json({ success: true, data, message: 'Organization settings saved' });
});

/** SUPER_ADMIN only — restore standard Pexbit defaults. */
export const resetOrgSettings = asyncHandler(async (req, res) => {
  const data = await resetOrganizationSettings(req.companyId);
  res.json({ success: true, data, message: 'Organization settings reset to Pexbit defaults' });
});
