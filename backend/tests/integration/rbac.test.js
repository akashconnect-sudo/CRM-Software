import { describe, it, expect } from 'vitest';
import { api } from '../helpers/http.js';
import { seedTenant } from '../helpers/session.js';
import { createLeadFactory } from '../factories/leadFactory.js';

describe('RBAC — server enforces permissions', () => {
  it('sales executive cannot delete leads, open Bin, or manage teams', async () => {
    const { company, tokens, users, auth } = await seedTenant(['SUPER_ADMIN', 'SALES_EXECUTIVE']);
    const lead = await createLeadFactory(company.id, {
      assignedToId: users.SALES_EXECUTIVE.id,
      status: 'ASSIGNED',
    });

    const del = await api().delete(`/api/leads/${lead.id}`).set(auth('SALES_EXECUTIVE'));
    expect(del.status).toBe(403);

    const bin = await api().get('/api/bin').set(auth('SALES_EXECUTIVE'));
    expect(bin.status).toBe(403);

    const teams = await api().get('/api/teams').set(auth('SALES_EXECUTIVE'));
    expect(teams.status).toBe(403);

    const settings = await api().get('/api/settings').set(auth('SALES_EXECUTIVE'));
    expect(settings.status).toBe(403);

    const imp = await api()
      .post('/api/leads/bulk-import')
      .set(auth('SALES_EXECUTIVE'))
      .send({ leads: [], assignmentMode: 'ROUND_ROBIN' });
    expect(imp.status).toBe(403);
  });

  it('manager can access teams and Bin; sales cannot empty Bin', async () => {
    const { tokens, auth } = await seedTenant(['MANAGER', 'SALES_EXECUTIVE']);
    const teams = await api().get('/api/teams').set(auth('MANAGER'));
    expect(teams.status).toBe(200);

    const bin = await api().get('/api/bin').set(auth('MANAGER'));
    expect([200, 403].includes(bin.status) || bin.status === 200).toBe(true);
    expect(bin.status).toBe(200);

    const empty = await api().post('/api/bin/empty').set(auth('SALES_EXECUTIVE'));
    expect(empty.status).toBe(403);
  });

  it('unauthenticated requests are rejected', async () => {
    const res = await api().get('/api/leads');
    expect(res.status).toBe(401);
  });
});
