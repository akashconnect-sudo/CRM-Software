import { describe, it, expect } from 'vitest';
import { api } from '../helpers/http.js';
import { seedTenant } from '../helpers/session.js';
import { createLeadFactory } from '../factories/leadFactory.js';
import { cacheKey } from '../../src/utils/cache.js';
import prisma from '../../src/config/db.js';

describe('Allocations + cache key rules', () => {
  it('assigns waiting leads with FEWEST_OPEN mode', async () => {
    const { auth, company, users } = await seedTenant([
      'SUPER_ADMIN',
      'SALES_EXECUTIVE',
      'TELECALLER',
    ]);

    // Give sales exec one open lead so telecaller is preferred
    await createLeadFactory(company.id, {
      phone: '9000000401',
      assignedToId: users.SALES_EXECUTIVE.id,
      status: 'ASSIGNED',
    });
    const waiting = await createLeadFactory(company.id, {
      phone: '9000000402',
      assignedToId: null,
      status: 'NEW',
    });

    const res = await api()
      .post('/api/teams/assign-waiting')
      .set(auth('SUPER_ADMIN'))
      .send({
        leadIds: [waiting.id],
        memberIds: [users.SALES_EXECUTIVE.id, users.TELECALLER.id],
        mode: 'FEWEST_OPEN',
      });
    expect(res.status).toBe(200);
    expect(res.body.data.assigned).toBe(1);

    const lead = await prisma.lead.findUnique({ where: { id: waiting.id } });
    expect(lead.assignedToId).toBe(users.TELECALLER.id);
  });

  it('cache keys always include company id', () => {
    expect(cacheKey('company-a', 'dashboard')).toContain('company-a');
    expect(() => cacheKey('', 'x')).toThrow();
  });

  it('settings ROUND_ROBIN persists for assignment method', async () => {
    const { auth } = await seedTenant(['SUPER_ADMIN']);
    await api()
      .put('/api/settings')
      .set(auth('SUPER_ADMIN'))
      .send({ lead_assignment_method: 'ROUND_ROBIN' });
    const get = await api().get('/api/settings').set(auth('SUPER_ADMIN'));
    const raw = JSON.stringify(get.body);
    expect(raw.toUpperCase()).toMatch(/ROUND_ROBIN|ROUND/);
  });
});
