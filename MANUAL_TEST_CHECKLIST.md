# Pexbit CRM — manual test checklist

Use against local `npm run dev` or staging. **Do not push/deploy from this checklist.**

## Auth & session

- [ ] Register / login as SUPER_ADMIN
- [ ] `/api/auth/me` returns user with `companyId`
- [ ] Logout clears session; protected routes redirect to login

## Leads & pipeline

- [ ] Create a lead (manual)
- [ ] Assign lead to a same-company employee
- [ ] Move lead through statuses (NEW → CONTACTED → FOLLOW_UP → CONVERTED)
- [ ] Kanban / detail show org pipeline **label overrides** if set in Organization customization
- [ ] Reject assign to a user ID from another company (expect 400)

## IVR

- [ ] Employees: set IVR Agent ID / extension
- [ ] Click-to-call from lead still opens / initiates (demo mode OK if `ivr_api_url` empty)
- [ ] Call history lists only this company’s calls

## Org settings (SUPER_ADMIN)

- [ ] Settings → Organization customization loads
- [ ] Change primary color → UI `--primary` updates after save/refresh
- [ ] Set custom logo URL → sidebar/brand logo updates
- [ ] Toggle dashboard widgets → Dashboard hides/shows panels
- [ ] Reset to defaults restores Pexbit look

## Tenant isolation (two orgs)

- [ ] Create/login Org A and Org B
- [ ] Org A cannot open Org B lead by UUID (404)
- [ ] Org A cannot complete Org B follow-up by UUID (404)
- [ ] Org A cannot initiate call with Org B `employeeId` (400)

## Redis

- [ ] **Without** `REDIS_URL`: app works; API logs `[redis] REDIS_URL not set`
- [ ] **With** Redis + `REDIS_URL`: dashboard/settings still load; no user-facing errors if Redis stops mid-run (falls back to DB)

## Marketing / brand

- [ ] Landing shows Pexbit branding / purple CTAs
- [ ] Favicon and logo are Pexbit assets
- [ ] Sitemap/robots point at production host you configured

## Billing / RBAC smoke

- [ ] Non–super-admin cannot PUT `/api/organization-settings` (403)
- [ ] Manager can use leads/settings (existing roles) without regression
- [ ] Subscription / seat cards still render for SUPER_ADMIN
