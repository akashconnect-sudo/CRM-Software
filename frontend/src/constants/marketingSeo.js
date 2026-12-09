import brand from '../config/brand';

/** Canonical site URL from VITE_APP_URL (falls back to current origin in the browser). */
export const SITE_URL = brand.appUrl || 'https://crm.pexbit.in';
export const SITE_NAME = brand.name;
export const SITE_TAGLINE = brand.tagline;

/**
 * Per-page SEO. Titles stay under ~60 chars where practical.
 * Descriptions ~150 to 160 chars. No em dashes in copy.
 */
export const PAGE_SEO = {
  home: {
    path: '/',
    title: `${brand.name} | Sales CRM with Lead Pipeline and IVR Calling`,
    description:
      'Run leads, IVR click-to-call, follow-ups, and team reports in one workspace. Built for Indian sales floors. 10-day free trial, pay per person.',
    keywords:
      'pexbit crm, sales crm india, lead management software, ivr crm, follow up crm, call recording crm',
  },
  features: {
    path: '/features',
    title: `CRM Features | Lead Vault, IVR Calls, Follow-ups | ${brand.shortName}`,
    description:
      'See Lead Vault, Pulse scoring, IVR click-to-call, Follow-up Radar, Insight Studio reports, automation, and online billing in Pexbit CRM.',
    keywords:
      'crm features, lead vault, ivr click to call, follow up radar, sales automation india',
  },
  modules: {
    path: '/modules',
    title: `CRM Modules | Dashboard, Leads, Calls, Reports | ${brand.shortName}`,
    description:
      'Seven modules under one login: Command Center, Lead Vault, Call Bridge, Follow-up Radar, Insight Studio, Team Grid, and Control Room.',
    keywords:
      'crm modules, sales dashboard, lead pipeline, call history crm, team reports',
  },
  pricing: {
    path: '/pricing',
    title: `CRM Pricing | Per Person Plans and Free Trial | ${brand.name}`,
    description:
      'Starter, Professional, and Enterprise. Pay per person for 3, 6, or 12 months after a 10-day free trial. No card needed to start.',
    keywords:
      'crm pricing india, per user crm, ivr crm price, pexbit crm plans, razorpay crm',
  },
  faq: {
    path: '/faq',
    title: `CRM FAQ | Trial, Calling, Billing, Login | ${brand.shortName}`,
    description:
      'Answers on trial setup, IVR calling, lead import, billing, email login, data privacy, and plan upgrades for Pexbit CRM.',
    keywords: 'pexbit crm faq, ivr crm help, crm free trial, crm email login',
  },
  login: {
    path: '/login',
    title: `Sign in | ${brand.name}`,
    description:
      'Sign in or create a Pexbit CRM workspace. Manage leads, follow-ups, IVR calls, and team performance from one dashboard.',
    keywords: 'pexbit crm login, crm sign in, create crm workspace',
  },
};

/** Shared related links for in-page interlinking */
export const SEO_RELATED_LINKS = {
  home: [
    { to: '/features', label: 'Browse CRM features' },
    { to: '/modules', label: 'See product modules' },
    { to: '/pricing', label: 'Compare pricing' },
    { to: '/faq', label: 'Read common questions' },
  ],
  features: [
    { to: '/modules', label: 'How modules fit together' },
    { to: '/pricing', label: 'Which plan includes what' },
    { to: '/faq', label: 'IVR and setup FAQ' },
    { to: '/login?mode=register', label: 'Start free trial' },
  ],
  modules: [
    { to: '/features', label: 'Feature details' },
    { to: '/pricing', label: 'Plan limits and pricing' },
    { to: '/faq', label: 'FAQ' },
    { to: '/login?mode=register', label: 'Create a workspace' },
  ],
  pricing: [
    { to: '/features', label: 'What you get in the product' },
    { to: '/modules', label: 'Module overview' },
    { to: '/faq', label: 'Billing FAQ' },
    { to: '/login?mode=register', label: 'Start 10-day trial' },
  ],
  faq: [
    { to: '/features', label: 'Features' },
    { to: '/pricing', label: 'Pricing' },
    { to: '/modules', label: 'Modules' },
    { to: '/login?mode=register', label: 'Open a trial workspace' },
  ],
};
