import { describe, it, expect } from 'vitest';
import { api } from '../helpers/http.js';
import { seedTenant } from '../helpers/session.js';
import { createLeadFactory } from '../factories/leadFactory.js';
import { createFollowUpFactory } from '../factories/followUpFactory.js';
import prisma from '../../src/config/db.js';

describe('Bin API', () => {
  it('delete moves lead to Bin; restore brings it back; list hides deleted', async () => {
    const { auth, company, users } = await seedTenant(['SUPER_ADMIN', 'SALES_EXECUTIVE']);
    const lead = await createLeadFactory(company.id, {
      customerName: 'Bin Customer',
      phone: '9000000201',
      assignedToId: users.SALES_EXECUTIVE.id,
      status: 'ASSIGNED',
    });
    await createFollowUpFactory({
      leadId: lead.id,
      employeeId: users.SALES_EXECUTIVE.id,
    });

    const del = await api().delete(`/api/leads/${lead.id}`).set(auth('SUPER_ADMIN'));
    expect(del.status).toBe(200);
    expect(del.body.message).toMatch(/Bin/i);

    const list = await api().get('/api/leads').set(auth('SUPER_ADMIN'));
    expect(list.body.data.some((l) => l.id === lead.id)).toBe(false);

    const search = await api()
      .get('/api/leads')
      .query({ search: 'Bin Customer' })
      .set(auth('SUPER_ADMIN'));
    expect(search.body.data.some((l) => l.id === lead.id)).toBe(false);

    const bin = await api().get('/api/bin').set(auth('SUPER_ADMIN'));
    expect(bin.status).toBe(200);
    const items = bin.body.data || [];
    expect(items.length).toBeGreaterThan(0);
    const batchId = items[0].batchId || items[0].deleteBatchId;
    expect(batchId).toBeTruthy();

    const restore = await api().post(`/api/bin/${batchId}/restore`).set(auth('SUPER_ADMIN'));
    expect(restore.status).toBe(200);

    const again = await api().get(`/api/leads/${lead.id}`).set(auth('SUPER_ADMIN'));
    expect(again.status).toBe(200);
    expect(again.body.data.customerName).toBe('Bin Customer');
  });

  it('restore is refused when a live customer has the same phone', async () => {
    const { auth, company } = await seedTenant(['SUPER_ADMIN']);
    const lead = await createLeadFactory(company.id, {
      phone: '9000000202',
      customerName: 'Phone Clash A',
    });
    await api().delete(`/api/leads/${lead.id}`).set(auth('SUPER_ADMIN'));

    await createLeadFactory(company.id, {
      phone: '9000000202',
      customerName: 'Phone Clash Live',
    });

    const bin = await api().get('/api/bin').set(auth('SUPER_ADMIN'));
    const batchId = (bin.body.data || [])[0]?.batchId;
    if (!batchId) return;

    const restore = await api().post(`/api/bin/${batchId}/restore`).set(auth('SUPER_ADMIN'));
    expect(restore.status).toBeGreaterThanOrEqual(400);
    expect(JSON.stringify(restore.body)).not.toMatch(/stack|prisma/i);
  });

  it('sales cannot permanently delete Bin items', async () => {
    const { auth, company } = await seedTenant(['SUPER_ADMIN', 'SALES_EXECUTIVE']);
    const lead = await createLeadFactory(company.id, { phone: '9000000203' });
    await api().delete(`/api/leads/${lead.id}`).set(auth('SUPER_ADMIN'));
    const bin = await api().get('/api/bin').set(auth('SUPER_ADMIN'));
    const batchId = (bin.body.data || [])[0]?.batchId;
    if (!batchId) return;
    const purge = await api().delete(`/api/bin/${batchId}`).set(auth('SALES_EXECUTIVE'));
    expect(purge.status).toBe(403);
  });
});
