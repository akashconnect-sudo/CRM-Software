# Pexbit CRM

Full-stack CRM for lead management, sales team tracking, IVR call recording, follow-ups, and campaign-based lead handling.

## Live

Production host: `https://crm.pexbit.in` — see [`DEPLOY.md`](DEPLOY.md) (Vercel + Vercel Postgres now; AWS later).

## Features

- Secure authentication (email OTP / OAuth)
- Role-based access: Super Admin, Manager, Sales Employee
- Lead management, CSV/Excel import, round-robin assignment
- IVR / Amazon Connect integration and call history
- Follow-ups, reports, Google/Meta lead webhooks
- Multi-tenant workspaces (`companyId` isolation)

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | PostgreSQL (Vercel Postgres now → AWS RDS later) |
| ORM | Prisma |
| Auth | JWT |
| AI (optional) | Self-hosted — see [`ai-inference/README.md`](ai-inference/README.md) |

## Project structure

```text
├── api/
├── backend/
├── frontend/
├── infra/lambda/
├── scripts/
├── README.md
└── package.json
```

## Local development

```bash
# Backend
cd backend
cp .env.example .env   # set DATABASE_URL, JWT_SECRET, FRONTEND_URL=http://localhost:5173
npx prisma generate
npx prisma db push
npm run dev

# Frontend (another terminal)
cd frontend
npm run dev
```

Or from repo root: `npm run dev` (API + Vite together).

## License

MIT
