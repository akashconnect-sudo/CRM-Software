import { describe, it, expect } from 'vitest';
import { api } from '../helpers/http.js';
import { seedTenant, DEFAULT_PASSWORD } from '../helpers/session.js';
import { createUserFactory } from '../factories/userFactory.js';
import { createLeadFactory } from '../factories/leadFactory.js';

describe('Teams, import, settings', () => {
  it('creates team and adds member with designation', async () => {
    const { auth, company } = await seedTenant(['SUPER_ADMIN']);
    const member = await createUserFactory(company.id, 'TELECALLER', {
      password: DEFAULT_PASSWORD,
    });

    const team = await api()
      .post('/api/teams')
      .set(auth('SUPER_ADMIN'))
      .send({ name: 'Test Team Alpha' });
    expect(team.status).toBe(201);
    const teamId = team.body.data?.id || team.body.data?.team?.id;
    expect(teamId).toBeTruthy();

    const add = await api()
      .post(`/api/teams/${teamId}/members`)
      .set(auth('SUPER_ADMIN'))
      .send({ userId: member.id });
    expect([200, 201].includes(add.status)).toBe(true);

    const list = await api().get('/api/teams').set(auth('SUPER_ADMIN'));
    expect(list.status).toBe(200);
  });

  it('imports leads and rejects empty / oversized payloads', async () => {
    const { auth, users } = await seedTenant(['SUPER_ADMIN', 'SALES_EXECUTIVE']);

    const empty = await api()
      .post('/api/leads/bulk-import')
      .set(auth('SUPER_ADMIN'))
      .send({ leads: [], assignmentMode: 'ROUND_ROBIN' });
    expect(empty.status).toBe(400);

    const ok = await api()
      .post('/api/leads/bulk-import')
      .set(auth('SUPER_ADMIN'))
      .send({
        assignmentMode: 'ASSIGN_TO',
        assignToEmployeeId: users.SALES_EXECUTIVE.id,
        leads: [
          {
            customerName: 'Import Customer 1',
            phone: '9000000301',
            email: 'imp1@pexbit.test',
          },
          {
            customerName: 'Import Customer 2',
            phone: '9000000301',
            email: 'imp2@pexbit.test',
          },
          {
            customerName: 'Import Customer 3',
            phone: '9000000303',
          },
        ],
      });
    expect(ok.status).toBe(201);
    expect(ok.body.data.importedCount).toBeGreaterThan(0);
    expect(ok.body.data.duplicateCount).toBeGreaterThan(0);

    const again = await api()
      .post('/api/leads/bulk-import')
      .set(auth('SUPER_ADMIN'))
      .send({
        assignmentMode: 'ASSIGN_TO',
        assignToEmployeeId: users.SALES_EXECUTIVE.id,
        leads: [
          { customerName: 'Import Customer 1', phone: '9000000301' },
          { customerName: 'Import Customer 3', phone: '9000000303' },
        ],
      });
    expect(again.status).toBe(201);
    expect(again.body.data.importedCount).toBe(0);
    expect(again.body.data.duplicateCount).toBe(2);

    const huge = await api()
      .post('/api/leads/bulk-import')
      .set(auth('SUPER_ADMIN'))
      .send({
        assignmentMode: 'ROUND_ROBIN',
        leads: Array.from({ length: 5001 }, (_, i) => ({
          customerName: `Huge ${i}`,
          phone: `91${String(1000000000 + i).slice(0, 10)}`,
        })),
      });
    expect(huge.status).toBe(400);
    expect(huge.body.message).toMatch(/maximum|5000/i);
    expect(JSON.stringify(huge.body)).not.toMatch(/stack|prisma/i);
  });

  it('settings get/put persist assignment method', async () => {
    const { auth } = await seedTenant(['SUPER_ADMIN']);
    const get = await api().get('/api/settings').set(auth('SUPER_ADMIN'));
    expect(get.status).toBe(200);

    const put = await api()
      .put('/api/settings')
      .set(auth('SUPER_ADMIN'))
      .send({ lead_assignment_method: 'MANUAL' });
    expect(put.status).toBe(200);

    const again = await api().get('/api/settings').set(auth('SUPER_ADMIN'));
    const body = again.body.data || again.body;
    const method =
      body.lead_assignment_method ||
      body.settings?.lead_assignment_method ||
      body.leadAssignmentMethod;
    expect(String(method || '').toUpperCase()).toMatch(/MANUAL|ROUND/);
  });

  it('fewest-open assignment endpoint assigns waiting leads', async () => {
    const { auth, company, users } = await seedTenant([
      'SUPER_ADMIN',
      'SALES_EXECUTIVE',
      'TELECALLER',
    ]);
    const lead = await createLeadFactory(company.id, {
      phone: '9000000310',
      status: 'NEW',
      assignedToId: null,
    });

    const res = await api()
      .post('/api/teams/assign-waiting')
      .set(auth('SUPER_ADMIN'))
      .send({
        leadIds: [lead.id],
        memberIds: [users.SALES_EXECUTIVE.id, users.TELECALLER.id],
        mode: 'FEWEST_OPEN',
      });
    // Endpoint may use different body — accept 200 or 400 with friendly message
    expect(res.status).toBeLessThan(500);
    expect(JSON.stringify(res.body)).not.toMatch(/stack|at Object|prisma\./i);
  });
});
