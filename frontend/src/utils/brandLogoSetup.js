/** Session flag: show brand logo onboarding once after new workspace create. */
export const BRAND_LOGO_SETUP_KEY = 'crm-brand-logo-setup';

export function markBrandLogoSetupPending() {
  try {
    sessionStorage.setItem(BRAND_LOGO_SETUP_KEY, '1');
  } catch {
    /* ignore private mode */
  }
}

export function clearBrandLogoSetupPending() {
  try {
    sessionStorage.removeItem(BRAND_LOGO_SETUP_KEY);
  } catch {
    /* ignore */
  }
}

export function isBrandLogoSetupPending() {
  try {
    return sessionStorage.getItem(BRAND_LOGO_SETUP_KEY) === '1';
  } catch {
    return false;
  }
}
