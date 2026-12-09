import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { organizationSettingsApi } from '../api';
import { useAuth } from './AuthContext';
import brand from '../config/brand';
import { STATUS_LABELS as DEFAULT_STATUS_LABELS } from '../utils/constants';

export const OrgSettingsContext = createContext(null);

const DEFAULT_SETTINGS = {
  branding: { logoUrl: null, primaryColor: null },
  modules: {},
  customFields: [],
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
  meta: {
    productName: brand.name,
    defaultPrimary: brand.primary,
    defaultLogo: brand.logo?.light || '/pexbit-logo.png',
  },
};

function applyBrandingToDom(branding, meta) {
  const root = document.documentElement;
  const primary = branding?.primaryColor || meta?.defaultPrimary || brand.primary;
  root.style.setProperty('--primary', primary);
  root.style.setProperty('--sidebar-active', primary);
  root.style.setProperty('--auth-gold', primary);
  // Soft glow from primary
  root.style.setProperty('--primary-glow', `${primary}2e`);
  root.style.setProperty('--auth-gold-glow', `${primary}2e`);
}

function clearBrandingFromDom() {
  const root = document.documentElement;
  for (const prop of [
    '--primary',
    '--sidebar-active',
    '--auth-gold',
    '--primary-glow',
    '--auth-gold-glow',
  ]) {
    root.style.removeProperty(prop);
  }
}

export function OrgSettingsProvider({ children }) {
  const { user } = useAuth();
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!user) {
      setSettings(DEFAULT_SETTINGS);
      clearBrandingFromDom();
      return null;
    }
    setLoading(true);
    try {
      const res = await organizationSettingsApi.get();
      const data = res.data?.data || DEFAULT_SETTINGS;
      setSettings(data);
      applyBrandingToDom(data.branding, data.meta);
      return data;
    } catch {
      setSettings(DEFAULT_SETTINGS);
      applyBrandingToDom(DEFAULT_SETTINGS.branding, DEFAULT_SETTINGS.meta);
      return DEFAULT_SETTINGS;
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => () => clearBrandingFromDom(), []);

  const statusLabels = useMemo(() => {
    const overrides = settings?.pipelineStages || {};
    return { ...DEFAULT_STATUS_LABELS, ...overrides };
  }, [settings]);

  // Custom company logo only (null = show avatar / default Pexbit in BrandLogo).
  // Never fall back to Pexbit here or the top bar always looks "branded" as Pexbit.
  const logoUrl = settings?.branding?.logoUrl || null;

  const primaryColor =
    settings?.branding?.primaryColor ||
    settings?.meta?.defaultPrimary ||
    brand.primary;

  const value = useMemo(
    () => ({
      settings,
      loading,
      refresh,
      statusLabels,
      logoUrl,
      primaryColor,
      customFields: settings?.customFields || [],
      dashboardWidgets: settings?.dashboard?.widgets || DEFAULT_SETTINGS.dashboard.widgets,
      moduleOverrides: settings?.modules || {},
      setSettingsLocal: setSettings,
    }),
    [settings, loading, refresh, statusLabels, logoUrl, primaryColor]
  );

  return (
    <OrgSettingsContext.Provider value={value}>{children}</OrgSettingsContext.Provider>
  );
}

export function useOrgSettings() {
  return useContext(OrgSettingsContext);
}
