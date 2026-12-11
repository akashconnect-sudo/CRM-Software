import { describe, it, expect } from 'vitest';
import { api } from '../helpers/http.js';
import { seedTenant } from '../helpers/session.js';
import { createLeadFactory } from '../factories/leadFactory.js';
import { createTeamFactory } from '../factories/teamFactory.js';
import { createFollowUpFactory } from '../factories/followUpFactory.js';

describe('MULTI-COMPANY ISOLATION', () => {
  it('company A cannot read, update, delete, or detect company B leads by id', async () => {
    const a = await seedTenant(['SUPER_ADMIN', 'MANAGER']);
    const b = await seedTenant(['SUPER_ADMIN']);

    const leadB = await createLeadFactory(b.company.id, {
      customerName: 'Secret Customer B',
      phone: '9000000888',
    });
    const teamB = await createTeamFactory(b.company.id, { name: 'Secret Team B' });

    const get = await api().get(`/api/leads/${leadB.id}`).set(a.auth('SUPER_ADMIN'));
    expect(get.status).toBe(404);
    expect(JSON.stringify(get.body)).not.toMatch(/Secret Customer B/i);

    const put = await api()
      .put(`/api/leads/${leadB.id}`)
      .set(a.auth('SUPER_ADMIN'))
      .send({ customerName: 'Hacked' });
    expect([403, 404].includes(put.status)).toBe(true);

    const del = await api().delete(`/api/leads/${leadB.id}`).set(a.auth('SUPER_ADMIN'));
    expect([403, 404].includes(del.status)).toBe(true);

    const list = await api().get('/api/leads').set(a.auth('SUPER_ADMIN'));
    expect(list.status).toBe(200);
    const ids = (list.body.data || []).map((l) => l.id);
    expect(ids).not.toContain(leadB.id);

    const search = await api()
      .get('/api/leads')
      .query({ search: 'Secret Customer B' })
      .set(a.auth('SUPER_ADMIN'));
    expect(search.status).toBe(200);
    expect((search.body.data || []).some((l) => l.id === leadB.id)).toBe(false);

    // Team from B should not appear for A
    const teams = await api().get('/api/teams').set(a.auth('SUPER_ADMIN'));
    expect(teams.status).toBe(200);
    const flat = JSON.stringify(teams.body);
    expect(flat).not.toContain(teamB.id);
    expect(flat).not.toMatch(/Secret Team B/i);
  });

  it('each company has its own Bin — A never lists B items; restore/purge by B batchId is 404 for A', async () => {
    const a = await seedTenant(['SUPER_ADMIN']);
    const b = await seedTenant(['SUPER_ADMIN']);
    const leadA = await createLeadFactory(a.company.id, {
      phone: '9000000776',
      customerName: 'Company A Bin Only',
    });
    const leadB = await createLeadFactory(b.company.id, {
      phone: '9000000777',
      customerName: 'Company B Bin Only',
    });

    expect((await api().delete(`/api/leads/${leadA.id}`).set(a.auth('SUPER_ADMIN'))).status).toBe(
      200
    );
    expect((await api().delete(`/api/leads/${leadB.id}`).set(b.auth('SUPER_ADMIN'))).status).toBe(
      200
    );

    const binA = await api().get('/api/bin').set(a.auth('SUPER_ADMIN'));
    const binB = await api().get('/api/bin').set(b.auth('SUPER_ADMIN'));
    expect(binA.status).toBe(200);
    expect(binB.status).toBe(200);

    const labelsA = JSON.stringify(binA.body);
    const labelsB = JSON.stringify(binB.body);
    expect(labelsA).toMatch(/Company A Bin Only/);
    expect(labelsA).not.toMatch(/Company B Bin Only/);
    expect(labelsB).toMatch(/Company B Bin Only/);
    expect(labelsB).not.toMatch(/Company A Bin Only/);

    // Retention fields present (30-day window per company)
    const itemA = (binA.body.data || []).find((r) => r.itemType === 'LEAD');
    expect(itemA?.daysLeft).toBeGreaterThan(0);
    expect(itemA?.daysLeft).toBeLessThanOrEqual(30);
    expect(itemA?.purgeAt).toBeTruthy();

    const batchB = (binB.body.data || [])[0]?.batchId;
    expect(batchB).toBeTruthy();

    const restore = await api().post(`/api/bin/${batchB}/restore`).set(a.auth('SUPER_ADMIN'));
    expect(restore.status).toBe(404);

    const purge = await api().delete(`/api/bin/${batchB}`).set(a.auth('SUPER_ADMIN'));
    expect(purge.status).toBe(404);

    // Emptying A must not clear B's Bin
    expect((await api().post('/api/bin/empty').set(a.auth('SUPER_ADMIN'))).status).toBe(200);
    const binBAfter = await api().get('/api/bin').set(b.auth('SUPER_ADMIN'));
    expect(JSON.stringify(binBAfter.body)).toMatch(/Company B Bin Only/);

    const listA = await api().get('/api/leads').set(a.auth('SUPER_ADMIN'));
    expect((listA.body.data || []).some((l) => l.id === leadB.id)).toBe(false);
  });

  it('follow-ups stay company-scoped', async () => {
    const a = await seedTenant(['SUPER_ADMIN', 'SALES_EXECUTIVE']);
    const b = await seedTenant(['SUPER_ADMIN', 'SALES_EXECUTIVE']);
    const leadB = await createLeadFactory(b.company.id, {
      assignedToId: b.users.SALES_EXECUTIVE.id,
      status: 'ASSIGNED',
    });
    await createFollowUpFactory({
      leadId: leadB.id,
      employeeId: b.users.SALES_EXECUTIVE.id,
    });

    const fu = await api().get('/api/follow-ups').set(a.auth('SUPER_ADMIN'));
    expect(fu.status).toBe(200);
    const blob = JSON.stringify(fu.body);
    expect(blob).not.toContain(leadB.id);
  });
});
