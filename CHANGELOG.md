# Changelog — Pexbit CRM rebrand

All notable changes for the Pexbit CRM rebrand and multi-org readiness work (Phases 0–7). Production target: `https://crm.pexbit.in`. **Not pushed / not deployed.**

## Summary

- Rebranded product to **Pexbit CRM** (purple `#A100FF`, new logo/favicon).
- Kept tenant model as **`Company` / `companyId`** (no Organization rename).
- Added optional **Redis** cache-aside (`REDIS_URL`) with DB fallback.
- Added **`organization_settings`** for per-org branding, modules, custom fields, pipeline labels, dashboard widgets.
- Hardened **tenant isolation** on leads, follow-ups, IVR calls, and Google/Meta webhooks.
- Removed old brand domains/docs; env examples point at Pexbit / AWS RDS.

---

## Added

| File | Notes |
|------|--------|
| `.env.example` | Root env template |
| `backend/src/config/brand.js` | Backend brand constants |
| `backend/src/config/redis.js` | Lazy ioredis client |
| `backend/src/utils/cache.js` | Cache-aside + org-scoped invalidation |
| `backend/src/services/organizationSettingsService.js` | Defaults, sanitize, Redis-backed get/upsert/reset |
| `backend/src/controllers/organizationSettingsController.js` | Org settings HTTP handlers |
| `backend/src/routes/organizationSettingsRoutes.js` | `GET/PUT /organization-settings`, `POST /reset` |
| `backend/prisma/apply-organization-settings-migration.js` | Creates `organization_settings` table |
| `frontend/src/config/brand.js` | Frontend brand source of truth |
| `frontend/src/context/OrgSettingsContext.jsx` | Loads org config after login; applies CSS tokens |
| `frontend/src/components/settings/OrgCustomizationCard.jsx` | SUPER_ADMIN UI for org customization |
| `frontend/public/pexbit-logo.png` | Product logo |
| `frontend/public/favicon.png` | Favicon |

## Modified — root / docs / infra

| File |
|------|
| `package.json`, `package-lock.json` |
| `.gitignore` |
| `README.md`, `DEPLOY.md`, `MULTI-TENANT.md`, `STABILITY.md`, `CONNECT_LAMBDA_SETUP.md` |
| `vercel.json` |
| `scripts/setup-and-run.ps1`, `scripts/push-vercel-env.ps1`, `scripts/vercel-env.example` |
| `ai-inference/README.md`, `ai-inference/.env.runpod.example`, `ai-inference/bootstrap-runpod.sh` |
| `infra/lambda/welcome-email/README.md`, `index.js`, `package.json`, `template.js`, `python/lambda_function.py` |

## Modified — backend

| File |
|------|
| `backend/package.json`, `backend/package-lock.json` |
| `backend/.env.example` |
| `backend/prisma/schema.prisma` (`OrganizationSettings` model) |
| `backend/prisma/seed.js` |
| `backend/scripts/ai-worker.js` |
| `backend/src/app.js`, `backend/src/index.js` |
| `backend/src/config/db.js`, `backend/src/config/env.js` (`REDIS_URL`) |
| `backend/src/routes/index.js` |
| `backend/src/controllers/leadController.js` |
| `backend/src/controllers/employeeController.js` |
| `backend/src/controllers/followUpController.js` |
| `backend/src/controllers/reportController.js` |
| `backend/src/controllers/callController.js` |
| `backend/src/middleware/webhookAuth.js`, `backend/src/middleware/resilience.js` |
| `backend/src/services/settingsService.js` |
| `backend/src/services/ivrCallService.js` |
| `backend/src/services/billingService.js` |
| `backend/src/services/authOtpService.js` |
| `backend/src/services/otpDeliveryService.js` |
| `backend/src/services/mailTransport.js` |
| `backend/src/services/notificationEmailService.js` |
| `backend/src/services/welcomeEmailService.js` |

## Modified — frontend

| File |
|------|
| `frontend/package.json`, `frontend/package-lock.json` |
| `frontend/.env.example` |
| `frontend/index.html`, `frontend/vite.config.js`, `frontend/tailwind.config.js` |
| `frontend/public/robots.txt`, `frontend/public/sitemap.xml` |
| `frontend/src/App.jsx`, `frontend/src/index.css` |
| `frontend/src/api/client.js`, `frontend/src/api/index.js` |
| `frontend/src/components/BrandLogo.jsx`, `frontend/src/components/Sidebar.jsx` |
| `frontend/src/components/StatCard.jsx`, `frontend/src/components/DeskPage.jsx` |
| `frontend/src/components/auth/AuthFormPanel.jsx` |
| `frontend/src/components/leads/LeadsKanban.jsx` |
| `frontend/src/components/marketing/MarketingFooter.jsx`, `MarketingNavbar.jsx` |
| `frontend/src/constants/marketingContent.js`, `marketingSeo.js` |
| `frontend/src/pages/Dashboard.jsx`, `Landing.jsx`, `Settings.jsx`, `PlanLocked.jsx` |
| `frontend/src/pages/desk/FollowUpCalendar.jsx` |
| `frontend/src/utils/notificationSound.js`, `razorpayCheckout.js`, `leadPulseScore.js`, `chartTheme.js` |

## Deleted

| File |
|------|
| `REDEPLOY-VERCEL.md` |
| `VERCEL-ARGROUPADS.md` |
| `VERCEL-DOMAIN-MIGRATION.md` |
| `VERCEL-FIX-OLD-REDEPLOY.md` |
| `VERCEL-SETUP.md` |
| `frontend/public/logo.png` (replaced by `pexbit-logo.png`) |

---

## Ops notes

- Set `REDIS_URL` to enable cache; omit it to run DB-only (warning logged, no user errors).
- Apply org settings schema: `npm run db:migrate-org-settings --prefix backend` (or `prisma db push`).
- Org customization: Settings → **Organization customization** (SUPER_ADMIN).
- Webhooks (Google/Meta) now **fail closed** if secret is missing/mismatched — configure secrets before re-enabling ad intake.
