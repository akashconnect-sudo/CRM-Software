import prisma from '../config/db.js';
import {
  cacheGetOrSet,
  cacheKey,
  cacheInvalidateOrg,
  TTL,
} from '../utils/cache.js';
import { brand } from '../config/brand.js';

/** Canonical defaults — every org starts as standard Pexbit CRM. */
export const DEFAULT_ORG_SETTINGS = {
  branding: {
    logoUrl: null,
    primaryColor: null,
  },
  /** Soft feature flags on top of plan modules. Empty = use subscription/plan only. */
  modules: {},
  /** [{ id, key, label, type: 'text'|'number'|'date'|'select', required, options? }] */
  customFields: [],
  /** Label overrides only — keys stay LeadStatus enums (NEW, CONTACTED, …). */
  pipelineStages: {},
  dashboard: {
    widgets: [
      'stats',
      'pipeline',
      'followups',
      'sources',
      'calls',
      'performance',
      'advisor',
    ],
    layout: 'default',
  },
};

const HEX_COLOR = /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/;
const ALLOWED_WIDGETS = new Set(DEFAULT_ORG_SETTINGS.dashboard.widgets);
const ALLOWED_FIELD_TYPES = new Set(['text', 'number', 'date', 'select']);

function asObject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return value;
}

function mergeDeep(base, override) {
  const out = { ...base };
  for (const [key, val] of Object.entries(override || {})) {
    if (
      val &&
      typeof val === 'object' &&
      !Array.isArray(val) &&
      base[key] &&
      typeof base[key] === 'object' &&
      !Array.isArray(base[key])
    ) {
      out[key] = mergeDeep(base[key], val);
    } else if (val !== undefined) {
      out[key] = val;
    }
  }
  return out;
}

const LOGO_DATA_URL =
  /^data:image\/(png|webp);base64,[A-Za-z0-9+/=\s]+$/i;
const LOGO_HTTP_URL = /^https?:\/\/.+/i;
/** ~650KB raw ≈ safe for serverless JSON + company-scoped storage */
const LOGO_MAX_CHARS = 900_000;

function sanitizeLogoUrl(raw) {
  if (raw === null || raw === '') return null;
  if (typeof raw !== 'string') return undefined;
  const url = raw.trim();
  if (!url) return null;
  if (LOGO_DATA_URL.test(url)) {
    if (url.length > LOGO_MAX_CHARS) {
      throw Object.assign(
        new Error('Logo file is too large. Use a PNG or WebP under ~500KB.'),
        { statusCode: 400 }
      );
    }
    return url.replace(/\s+/g, '');
  }
  if (LOGO_HTTP_URL.test(url)) {
    return url.slice(0, 2048);
  }
  throw Object.assign(
    new Error('Logo must be a PNG/WebP upload or an http(s) image URL.'),
    { statusCode: 400 }
  );
}

function sanitizeBranding(input) {
  const src = asObject(input);
  const branding = {};
  if (src.logoUrl !== undefined) {
    branding.logoUrl = sanitizeLogoUrl(src.logoUrl);
  }
  if (src.primaryColor !== undefined) {
    if (src.primaryColor === null || src.primaryColor === '') {
      branding.primaryColor = null;
    } else if (typeof src.primaryColor === 'string' && HEX_COLOR.test(src.primaryColor.trim())) {
      branding.primaryColor = src.primaryColor.trim();
    }
  }
  return branding;
}

/**
 * Persist company logo (data URL) — scoped by companyId via organization_settings.
 */
export async function setOrganizationLogo(companyId, dataUrl) {
  const logoUrl = sanitizeLogoUrl(dataUrl);
  return upsertOrganizationSettings(companyId, {
    branding: { logoUrl },
  });
}

function sanitizeModules(input) {
  const src = asObject(input);
  const modules = {};
  for (const [key, val] of Object.entries(src)) {
    if (typeof val === 'boolean' && /^[A-Z][A-Z0-9_]{0,40}$/.test(key)) {
      modules[key] = val;
    }
  }
  return modules;
}

function sanitizeCustomFields(input) {
  if (!Array.isArray(input)) return [];
  return input
    .slice(0, 40)
    .map((raw, index) => {
      const row = asObject(raw);
      const key = String(row.key || row.id || `field_${index + 1}`)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, '_')
        .slice(0, 40);
      if (!key) return null;
      const type = ALLOWED_FIELD_TYPES.has(row.type) ? row.type : 'text';
      const field = {
        id: String(row.id || key).slice(0, 64),
        key,
        label: String(row.label || key).trim().slice(0, 80) || key,
        type,
        required: Boolean(row.required),
      };
      if (type === 'select' && Array.isArray(row.options)) {
        field.options = row.options
          .map((o) => String(o).trim().slice(0, 80))
          .filter(Boolean)
          .slice(0, 30);
      }
      return field;
    })
    .filter(Boolean);
}

function sanitizePipelineStages(input) {
  const src = asObject(input);
  const stages = {};
  for (const [status, label] of Object.entries(src)) {
    if (!/^[A-Z][A-Z0-9_]{0,40}$/.test(status)) continue;
    if (label == null || label === '') continue;
    stages[status] = String(label).trim().slice(0, 60);
  }
  return stages;
}

function sanitizeDashboard(input) {
  const src = asObject(input);
  let widgets = DEFAULT_ORG_SETTINGS.dashboard.widgets;
  if (Array.isArray(src.widgets)) {
    const next = src.widgets
      .map((w) => String(w))
      .filter((w) => ALLOWED_WIDGETS.has(w));
    if (next.length) widgets = [...new Set(next)];
  }
  const layout =
    typeof src.layout === 'string' && src.layout.trim()
      ? src.layout.trim().slice(0, 40)
      : 'default';
  return { widgets, layout };
}

/** Normalize + merge with defaults for API responses. */
export function resolveOrgSettings(rawConfig) {
  const raw = asObject(rawConfig);
  return {
    branding: sanitizeBranding(raw.branding),
    modules: sanitizeModules(raw.modules),
    customFields: sanitizeCustomFields(raw.customFields),
    pipelineStages: sanitizePipelineStages(raw.pipelineStages),
    dashboard: sanitizeDashboard(raw.dashboard),
    meta: {
      productName: brand.name,
      defaultPrimary: brand.primary,
      defaultLogo: '/pexbit-logo.png',
    },
  };
}

export function sanitizeOrgSettingsPatch(body) {
  const src = asObject(body);
  const patch = {};
  if (src.branding !== undefined) patch.branding = sanitizeBranding(src.branding);
  if (src.modules !== undefined) patch.modules = sanitizeModules(src.modules);
  if (src.customFields !== undefined) patch.customFields = sanitizeCustomFields(src.customFields);
  if (src.pipelineStages !== undefined) {
    patch.pipelineStages = sanitizePipelineStages(src.pipelineStages);
  }
  if (src.dashboard !== undefined) patch.dashboard = sanitizeDashboard(src.dashboard);
  return patch;
}

async function invalidateOrgSettingsCache(companyId) {
  await cacheInvalidateOrg(companyId, ['orgsettings']);
}

export async function getOrganizationSettings(companyId) {
  if (!companyId) throw Object.assign(new Error('Company context required'), { statusCode: 403 });

  return cacheGetOrSet(cacheKey(companyId, 'orgsettings', 'all'), TTL.SETTINGS, async () => {
    const row = await prisma.organizationSettings.findUnique({
      where: { companyId },
      select: { config: true },
    });
    return resolveOrgSettings(row?.config);
  });
}

export async function upsertOrganizationSettings(companyId, body) {
  if (!companyId) throw Object.assign(new Error('Company context required'), { statusCode: 403 });

  const existing = await prisma.organizationSettings.findUnique({
    where: { companyId },
    select: { config: true },
  });

  const current = resolveOrgSettings(existing?.config);
  const patch = sanitizeOrgSettingsPatch(body);
  const next = mergeDeep(
    {
      branding: current.branding,
      modules: current.modules,
      customFields: current.customFields,
      pipelineStages: current.pipelineStages,
      dashboard: current.dashboard,
    },
    patch
  );

  // Arrays replace wholesale when provided
  if (patch.customFields) next.customFields = patch.customFields;
  if (patch.dashboard?.widgets) next.dashboard.widgets = patch.dashboard.widgets;
  if (patch.modules) next.modules = patch.modules;
  if (patch.pipelineStages) next.pipelineStages = patch.pipelineStages;

  await prisma.organizationSettings.upsert({
    where: { companyId },
    create: { companyId, config: next },
    update: { config: next },
  });

  await invalidateOrgSettingsCache(companyId);
  return getOrganizationSettings(companyId);
}

export async function resetOrganizationSettings(companyId) {
  if (!companyId) throw Object.assign(new Error('Company context required'), { statusCode: 403 });

  const blank = {
    branding: { ...DEFAULT_ORG_SETTINGS.branding },
    modules: {},
    customFields: [],
    pipelineStages: {},
    dashboard: { ...DEFAULT_ORG_SETTINGS.dashboard },
  };

  await prisma.organizationSettings.upsert({
    where: { companyId },
    create: { companyId, config: blank },
    update: { config: blank },
  });

  await invalidateOrgSettingsCache(companyId);
  return getOrganizationSettings(companyId);
}
