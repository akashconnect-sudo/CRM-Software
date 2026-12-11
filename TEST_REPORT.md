# Pexbit CRM — Test Report

Generated as part of the local automated testing + CI gate work. **No production deploy, push, or real mail/SMS was performed from this suite.**

## Scope

| Area | Status |
|------|--------|
| Static gates (lint, typecheck, format, deps, build) | Scripts in `package.json` / `scripts/*` |
| Unit tests (backend + frontend) | Vitest |
| Integration (API + throwaway Postgres `pexbit_crm_test`) | Vitest + Supertest |
| E2E (Chromium) | Playwright against API `:5001` + Vite `:5174` |
| Accessibility | axe-core via Playwright (`e2e/a11y.spec.js`) |
| Security | npm audit, Node secret-scan, optional gitleaks, headers/auth tests |
| Performance | k6 `perf/smoke.js` or Node latency fallback |
| Migrations | Prisma validate/push + Bin soft-delete column checks |
| CI | `.github/workflows/ci.yml` |

## Bin — per-company + 30 days

- Soft-deleted items live in **Bin** scoped by **login `companyId`**.
- Each company has its **own** Bin; company A cannot list/restore/purge company B.
- Retention copy and API use **30 days** (`BIN_RETENTION_DAYS=30`).
- Lead SNO allocation includes soft-deleted rows so Bin items do not collide on recreate.
- Covered by: `backend/tests/integration/bin.test.js`, `tenantIsolation`, `e2e/bin.company.spec.js`.

## How to run locally

```bash
# Throwaway DB must exist: pexbit_crm_test
npm run test:db:reset
npm run test:unit
npm run test:integration
npm run test:e2e
npm run test:security
npm run test:perf
npm run test:migrations
npm run verify          # full ordered gate
```

## User-only (not done by agents)

- Store real secrets in Vercel / hosting env (never commit).
- Enable GitHub branch protection requiring `CI / Verify`.
- Staging URL + smoke with real OTP providers when ready.
- Push / production promote only after green CI.

## Notes

- E2E uses `backend/.env.test` (OTP off, mock mail).
- Rate limiting is disabled when `NODE_ENV=test` so login storms do not false-fail suites.
- Visual baselines: `npm run test:e2e:visual` (opt-in `@visual`).
