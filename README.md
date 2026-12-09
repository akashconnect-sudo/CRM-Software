# Pexbit CRM

**Sales CRM + IVR** for multi-company teams — leads, follow-ups, call history, webhooks, and workspace billing in one product.

| | |
|---|---|
| **Product** | [Pexbit](https://pexbit.in) |
| **App** | [https://crm.pexbit.in](https://crm.pexbit.in) |
| **Support** | [infopexbit@gmail.com](mailto:infopexbit@gmail.com) |
| **Brand purple** | `#A100FF` |

---

## Table of contents

- [Overview](#overview)
- [Live environment](#live-environment)
- [Features](#features)
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [Repository structure](#repository-structure)
- [Roles & access](#roles--access)
- [Local development](#local-development)
- [Environment variables](#environment-variables)
- [Deploy (Vercel → AWS)](#deploy-vercel--aws)
- [SMTP & email](#smtp--email)
- [Webhooks](#webhooks)
- [Per-tenant customization](#per-tenant-customization)
- [Related docs](#related-docs)
- [License](#license)

---

## Overview

Pexbit CRM is a **multi-tenant** full-stack application. Each customer gets an isolated **workspace** (`Company` / `companyId`). One codebase serves every tenant — branding and options are controlled with **org settings** and env, not separate forks.

**Product surface**

- Public marketing site + auth (`/`, `/login`, pricing/features pages)
- Authenticated CRM (dashboard, leads, follow-ups, employees, reports, settings)
- API under `/api` (same origin in production via Vercel rewrites)

---

## Live environment

| Item | Value |
|------|--------|
| Production URL | **https://crm.pexbit.in** |
| Hosting (now) | [Vercel](https://vercel.com) (Hobby/Pro) |
| Database (now) | **Vercel Postgres** (Storage) |
| Target later | AWS (RDS + EC2/ECS) when client load grows |
| DNS | `crm` CNAME → Vercel (`pexbit.in` zone) |

Full deploy checklist: **[`DEPLOY.md`](DEPLOY.md)**

---

## Features

### Sales & pipeline

- Lead vault with list / kanban views
- CSV / Excel import and assignment (including round-robin)
- Follow-up radar & calendar
- Campaign-oriented lead handling
- Reports and dashboards

### Team & security

- Email OTP verification on sign-in / register
- Optional OAuth (Google, Microsoft, GitHub)
- Roles: **Super Admin**, **Manager**, **Sales Employee**
- JWT sessions
- Create new workspace **or** join an existing workspace (exact workspace name + role)

### Communications & integrations

- IVR / **Amazon Connect** contact events & call history
- Google Ads / Meta lead webhooks (scoped by `companyId`)
- Welcome + OTP email via SMTP (Gmail App Password) or optional Lambda

### Platform

- Free trial on new workspaces (configurable `TRIAL_DAYS`)
- Modular plans / prepaid seats (Razorpay-ready)
- Optional Redis cache-aside (`REDIS_URL`; falls back to DB)
- Optional self-hosted AI layer — see [`ai-inference/README.md`](ai-inference/README.md)
- Per-org customization (logo URL, theme tokens, modules, pipeline labels, dashboard widgets)

---

## Architecture

```text
Browser  →  https://crm.pexbit.in
              │
              ├─ Static SPA (Vite → frontend/dist)
              └─ /api/*  →  Vercel Serverless (api/index.js → Express)
                              │
                              └─ PostgreSQL (Vercel Postgres → later AWS RDS)
```

**Tenant isolation:** every business row is scoped by `companyId`. Auth tokens carry `userId`, `role`, and `companyId`. Webhooks must include `companyId` (see below).

**Customization model:** one shared codebase. Per-client UI/behavior changes go through `organization_settings` / feature flags — not a separate deploy per customer.

---

## Tech stack

| Layer | Technology |
|-------|------------|
| Frontend | React 18, Vite 5, Tailwind CSS, React Router, Recharts |
| Backend | Node.js, Express |
| API on Vercel | `api/index.js` → `backend/src/app.js` |
| Database | PostgreSQL |
| ORM | Prisma 5 |
| Auth | JWT + email OTP (+ optional OAuth) |
| Mail | Nodemailer SMTP (`infopexbit@gmail.com`) |
| Cache | Optional Redis (`ioredis`) |
| Payments | Razorpay (configured via env) |
| Infra extras | AWS Lambda (welcome email), Connect, S3 recordings |

---

## Repository structure

```text
.
├── api/                      # Vercel serverless entry → Express app
├── backend/                  # API, Prisma schema, services, workers
│   ├── prisma/               # schema.prisma, seeds, migration helpers
│   └── src/                  # routes, controllers, middleware
├── frontend/                 # Vite React SPA + public assets / logos
├── infra/lambda/             # Welcome-email & Connect helpers
├── ai-inference/             # Optional GPU inference (RunPod / EC2)
├── scripts/                  # Vercel env push, local setup helpers
├── vercel.json               # Install/build/output + /api rewrites
├── DEPLOY.md                 # Production deploy (Vercel + domain + SMTP)
├── MULTI-TENANT.md           # Tenant / company isolation notes
├── MANUAL_TEST_CHECKLIST.md  # Manual QA checklist
├── CHANGELOG.md              # Rebrand & platform changelog
└── README.md                 # This file
```

---

## Roles & access

| Role | Typical access |
|------|----------------|
| **SUPER_ADMIN** | Full workspace: billing, employees, settings, org customization |
| **MANAGER** | Team leads, reports, follow-ups (plan limits apply) |
| **SALES_EMPLOYEE** | Assigned leads, calls, follow-ups |

**Register paths**

1. **Create new workspace** — company name + plan/seats → Super Admin + trial  
2. **Join existing workspace** — exact workspace name + role (Manager / Sales) → seat checks on server  

Sign-in uses verified email (OTP) + password. Multi-workspace emails may require workspace name at login.

---

## Local development

**Requirements:** Node.js 20+, PostgreSQL connection string, Git.

```bash
# From repo root — API :5000 + Vite :5173
cp backend/.env.example backend/.env
# Edit backend/.env → DATABASE_URL, DIRECT_URL, JWT_SECRET, SMTP_*, FRONTEND_URL=http://localhost:5173

cd backend
npx prisma generate
npx prisma db push
# optional: npm run db:seed

cd ..
npm install
npm install --prefix frontend
npm run dev
```

| Service | URL |
|---------|-----|
| Web | http://localhost:5173 |
| API | http://localhost:5000/api |

Frontend example env: [`frontend/.env.example`](frontend/.env.example)  
Backend example env: [`backend/.env.example`](backend/.env.example)

---

## Environment variables

### Critical (production)

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | Postgres (pooled OK on Vercel) |
| `DIRECT_URL` | Direct Postgres URL for Prisma |
| `JWT_SECRET` | Session signing secret |
| `FRONTEND_URL` | `https://crm.pexbit.in` |
| `CORS_ORIGIN` | `https://crm.pexbit.in` |
| `API_BASE_URL` | `https://crm.pexbit.in` |
| `VITE_APP_URL` | `https://crm.pexbit.in` (build-time) |
| `SMTP_HOST` / `PORT` / `USER` / `PASS` / `FROM` | OTP + transactional mail |
| `AUTH_EMAIL_OTP_REQUIRED` | `true` in production |
| `TRIAL_DAYS` | New workspace trial length |

Leave **`VITE_API_URL` empty** in production so the SPA calls same-origin `/api`.

Helper template for Vercel CLI push: [`scripts/vercel-env.example`](scripts/vercel-env.example)

---

## Deploy (Vercel → AWS)

### Phase A — now (pre-clients)

1. Push `main` to GitHub  
2. Import **this** repo in Vercel (not an old fork)  
3. Framework preset: **Other** (not Next.js)  
4. Commands:
   - Install: `npm run vercel-install`
   - Build: `npm run vercel-build`
   - Output: `frontend/dist`
5. **Storage → Postgres** → link project → set `DATABASE_URL` + `DIRECT_URL`  
6. Add SMTP + JWT + URL env vars → Deploy  
7. Domain: `crm.pexbit.in` → Cloudflare `CNAME crm` → Vercel  

Details: **[`DEPLOY.md`](DEPLOY.md)**

### Phase B — later (paying clients)

| Piece | Move to |
|-------|---------|
| Database | AWS RDS PostgreSQL |
| App compute | EC2 / ECS (or hybrid) |
| Mail / IVR | SES + existing Lambdas / Connect |

Same git repo — change connection strings and host; no product fork.

---

## SMTP & email

Default mailbox: **`infopexbit@gmail.com`**

1. Enable Google **2-Step Verification**  
2. Create an [App Password](https://myaccount.google.com/apppasswords) for Mail  
3. Set `SMTP_PASS` to that app password (never the normal Gmail password)  
4. Redeploy after changing Vercel env  

Used for: login/register OTP, welcome mail (or via welcome-email Lambda when configured).

---

## Webhooks

Always pass **`companyId`** (workspace UUID):

```http
POST https://crm.pexbit.in/api/webhooks/google-leads?companyId=YOUR_COMPANY_UUID
POST https://crm.pexbit.in/api/webhooks/meta-leads?companyId=YOUR_COMPANY_UUID
POST https://crm.pexbit.in/api/connect/contact-event?companyId=YOUR_COMPANY_UUID
```

Per-company secrets live under **Settings**. Connect Lambda notes: [`CONNECT_LAMBDA_SETUP.md`](CONNECT_LAMBDA_SETUP.md)

---

## Per-tenant customization

When a single client needs a different dashboard or branding:

1. Prefer **`organization_settings`** (Settings UI / API)  
2. Or a **feature flag** keyed by `companyId`  
3. Avoid forking the repo per client  

Shared capabilities stay in code; per-tenant behavior stays in data/config.

---

## Related docs

| Doc | Topic |
|-----|--------|
| [`DEPLOY.md`](DEPLOY.md) | Vercel, domain, SMTP, AWS path |
| [`MULTI-TENANT.md`](MULTI-TENANT.md) | Company isolation |
| [`STABILITY.md`](STABILITY.md) | Resilience / ops notes |
| [`MANUAL_TEST_CHECKLIST.md`](MANUAL_TEST_CHECKLIST.md) | Manual QA |
| [`CHANGELOG.md`](CHANGELOG.md) | Rebrand & platform changes |
| [`infra/lambda/welcome-email/README.md`](infra/lambda/welcome-email/README.md) | Welcome email Lambda |
| [`ai-inference/README.md`](ai-inference/README.md) | Optional AI inference |

---

## License

MIT © Pexbit
