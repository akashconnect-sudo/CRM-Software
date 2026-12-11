/**
 * Pexbit CRM — single source of truth for product branding.
 * URLs come only from env (never hard-code production domains here).
 */
const envAppUrl = String(import.meta.env.VITE_APP_URL || '')
  .trim()
  .replace(/\/$/, '');
const envApiUrl = String(import.meta.env.VITE_API_URL || '')
  .trim()
  .replace(/\/$/, '');

export const brand = {
  name: 'Pexbit CRM',
  shortName: 'Pexbit',
  tagline: 'CRM + IVR for sales teams',
  supportEmail: 'infopexbit@gmail.com',
  logo: {
    light: '/pexbit-logo.png?v=asli3',
    dark: '/pexbit-logo.png?v=asli3',
    favicon: '/favicon.png?v=asli3',
  },
  /** Logo / brand purple */
  primary: '#A100FF',
  get appUrl() {
    if (envAppUrl) return envAppUrl;
    if (typeof window !== 'undefined' && window.location?.origin) return window.location.origin;
    return '';
  },
  get apiUrl() {
    return envApiUrl;
  },
};

export default brand;
