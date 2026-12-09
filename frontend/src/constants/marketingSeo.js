import brand from '../config/brand';

/** Canonical site URL — from VITE_APP_URL only (fallback: current origin at runtime). */
export const SITE_URL = brand.appUrl;
export const SITE_NAME = brand.name;
export const SITE_TAGLINE = brand.tagline;

export const PAGE_SEO = {
  home: {
    path: '/',
    title: `${brand.name} — Lead Management & IVR Call CRM | Free Trial`,
    description:
      'Sales CRM for teams: lead pipeline, IVR click-to-call, follow-ups, reports, and team roles in one workspace. Free trial. Pay per person.',
    keywords:
      'sales crm, lead management software, ivr crm, call management crm, sales follow up software, pexbit crm',
  },
  features: {
    path: '/features',
    title: `CRM Features — Lead Vault, IVR Calls, Follow-ups & Reports | ${brand.shortName}`,
    description: `Explore ${brand.name} features: Lead Pulse scoring, Kanban pipeline, IVR click-to-call, Follow-up Radar, Insight Studio, automation, and Razorpay billing.`,
    keywords:
      'crm features, lead scoring, ivr click to call crm, sales automation, follow up software',
  },
  modules: {
    path: '/modules',
    title: `CRM Modules — Command Center, Lead Vault, Call Bridge & More | ${brand.shortName}`,
    description:
      'Seven modules for sales teams: dashboard, leads, employees, IVR calls, follow-ups, reports, and settings — one login.',
    keywords:
      'crm modules, sales dashboard, lead pipeline software, call history crm, team performance reports',
  },
  pricing: {
    path: '/pricing',
    title: `CRM Pricing — Per Person, Prepaid | ${brand.name}`,
    description:
      'Pay per person, pick 3 / 6 / 12 months, one prepaid checkout after a free trial. Leads, IVR, or both.',
    keywords:
      'crm pricing, per user crm, ivr crm cost, sales crm trial, razorpay crm',
  },
  faq: {
    path: '/faq',
    title: `CRM FAQ — Setup, IVR, Billing & Email OTP Help | ${brand.shortName}`,
    description: `Answers about ${brand.name} setup, IVR calling, lead import, Razorpay billing, email OTP login, and plan upgrades.`,
    keywords: 'crm faq, ivr crm setup, pexbit crm help, razorpay crm billing',
  },
  login: {
    path: '/login',
    title: `Login — ${brand.name} Workspace`,
    description: `Sign in to your ${brand.name} workspace. Manage leads, follow-ups, IVR calls, and team performance from one dashboard.`,
    keywords: 'crm login, pexbit crm sign in',
  },
};
