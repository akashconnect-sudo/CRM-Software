# Deploy Pexbit CRM

## Phase A — Now (until paying clients): Vercel + Vercel Postgres

Use one Vercel project for the app. Use **Vercel Storage → Postgres** (Neon-backed) for the database. Same codebase; later swap `DATABASE_URL` to AWS RDS.

### A1. Create Vercel Postgres

1. Vercel project → **Storage** → **Create Database** → **Postgres**
2. Link it to this project (Production + Preview)
3. Vercel injects `POSTGRES_URL` / `DATABASE_URL` — copy into env if not auto-linked
4. Set both:
   - `DATABASE_URL` = pooled URL (often has `-pooler`)
   - `DIRECT_URL` = non-pooled / direct URL (Prisma migrate/push)

Local schema push once:

```bash
cd backend
# put DATABASE_URL + DIRECT_URL in backend/.env
npx prisma generate
npx prisma db push
```

### A2. Vercel project settings (important)

This app is **not Next.js**. On import:

| Setting | Value |
|---------|--------|
| Framework Preset | **Other** |
| Install Command | `npm run vercel-install` |
| Build Command | `npm run vercel-build` |
| Output Directory | `frontend/dist` |
| Root Directory | `./` |

`vercel.json` already encodes these; still set them in the UI so Next defaults do not win.

### A3. Environment variables (Production + Preview)

Minimum:

```text
DATABASE_URL=
DIRECT_URL=
JWT_SECRET=
JWT_EXPIRES_IN=7d
NODE_ENV=production
FRONTEND_URL=https://crm.pexbit.in
CORS_ORIGIN=https://crm.pexbit.in
API_BASE_URL=https://crm.pexbit.in
VITE_APP_URL=https://crm.pexbit.in
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=infopexbit@gmail.com
SMTP_PASS=
SMTP_FROM=Pexbit CRM <infopexbit@gmail.com>
AUTH_EMAIL_OTP_REQUIRED=true
AUTH_OTP_DEV_EXPOSE=false
TRIAL_DAYS=10
```

Leave `VITE_API_URL` empty (same-origin `/api` via Vercel rewrite).

Optional helper: copy [`scripts/vercel-env.example`](scripts/vercel-env.example) → `scripts/vercel-env.local`, then:

```powershell
powershell -File scripts/push-vercel-env.ps1
```

### A4. Deploy + domain

```bash
npx vercel --prod
```

Or push `main` to GitHub with Vercel Git integration enabled.

**Domain `crm.pexbit.in`**

1. Vercel → Domains → add `crm.pexbit.in`
2. Cloudflare DNS: `CNAME` name `crm` → `cname.vercel-dns.com` (or the target Vercel shows)

### A5. SMTP (Gmail App Password)

1. Google Account → 2-Step Verification ON  
2. [App passwords](https://myaccount.google.com/apppasswords) → create for Mail  
3. Put the 16-char code in `SMTP_PASS` (not the normal Gmail password)

---

## Phase B — Later (clients): AWS

| Piece | Move to |
|-------|---------|
| Database | AWS RDS PostgreSQL |
| App | EC2 / ECS (+ nginx) or keep frontend on CDN |
| Mail / IVR | SES + existing Lambdas / Connect |

Update only env URLs/secrets — no product fork.

---

## Local development

```bash
# Backend
cd backend
cp .env.example .env
npx prisma generate
npx prisma db push
npm run dev

# Frontend
cd frontend
npm run dev
```

Or from repo root: `npm run dev`.

## Webhooks (production)

Include `companyId`:

- Google: `https://crm.pexbit.in/api/webhooks/google-leads?companyId=…`
- Meta: `https://crm.pexbit.in/api/webhooks/meta-leads?companyId=…`
- Connect: `https://crm.pexbit.in/api/connect/contact-event?companyId=…`

## Troubleshooting

- **CORS:** `FRONTEND_URL` / `CORS_ORIGIN` must be exactly `https://crm.pexbit.in` (no trailing slash).
- **500 on login:** Check `DATABASE_URL` and `prisma db push`.
- **Build as Next.js:** Switch Framework to Other and set install/build/output above.
- **OTP mail:** SMTP App Password + redeploy after env change.
