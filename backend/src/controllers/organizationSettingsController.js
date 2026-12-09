import { asyncHandler } from '../utils/asyncHandler.js';
import {
  getOrganizationSettings,
  upsertOrganizationSettings,
  resetOrganizationSettings,
  setOrganizationLogo,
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

/** SUPER_ADMIN only — upload company logo (PNG / WebP only). */
export const uploadOrgLogo = asyncHandler(async (req, res) => {
  const dataUrl = req.body?.dataUrl || req.body?.logoUrl;
  if (!dataUrl) {
    return res.status(400).json({
      success: false,
      message: 'Upload a PNG or WebP logo file.',
    });
  }
  const data = await setOrganizationLogo(req.companyId, dataUrl);
  res.json({ success: true, data, message: 'Company logo updated' });
});

/** SUPER_ADMIN only — restore standard Pexbit defaults. */
export const resetOrgSettings = asyncHandler(async (req, res) => {
  const data = await resetOrganizationSettings(req.companyId);
  res.json({ success: true, data, message: 'Organization settings reset to Pexbit defaults' });
});
