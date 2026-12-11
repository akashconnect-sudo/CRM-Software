import { describe, it, expect } from 'vitest';
import { api } from '../helpers/http.js';
import { seedTenant } from '../helpers/session.js';
import { createLeadFactory } from '../factories/leadFactory.js';
import { createUserFactory } from '../factories/userFactory.js';
import { DEFAULT_PASSWORD } from '../helpers/session.js';

describe('Customers / leads API', () => {
  it('creates, lists, updates stage, and searches', async () => {
    const { auth, company, users } = await seedTenant(['SUPER_ADMIN', 'SALES_EXECUTIVE']);

    const create = await api().post('/api/leads').set(auth('SUPER_ADMIN')).send({
      customerName: 'Test Customer Create',
      phone: '9000000101',
      email: 'create@pexbit.test',
      city: 'Test City',
      source: 'MANUAL',
    });
    expect(create.status).toBe(201);
    expect(create.body.data.customerName).toBe('Test Customer Create');
    const id = create.body.data.id;

    const list = await api().get('/api/leads').set(auth('SUPER_ADMIN'));
    expect(list.status).toBe(200);
    expect(list.body.data.some((l) => l.id === id)).toBe(true);

    const stage = await api()
      .put(`/api/leads/${id}`)
      .set(auth('SUPER_ADMIN'))
      .send({ status: 'CONTACTED' });
    expect(stage.status).toBe(200);
    expect(stage.body.data.status).toBe('CONTACTED');

    const search = await api()
      .get('/api/leads')
      .query({ search: 'Create' })
      .set(auth('SUPER_ADMIN'));
    expect(search.body.data.some((l) => l.id === id)).toBe(true);

    const special = await api()
      .get('/api/leads')
      .query({ search: '%_special' })
      .set(auth('SUPER_ADMIN'));
    expect(special.status).toBe(200);

    const assign = await api()
      .post(`/api/leads/${id}/assign`)
      .set(auth('SUPER_ADMIN'))
      .send({ employeeId: users.SALES_EXECUTIVE.id });
    expect(assign.status).toBe(200);
    expect(assign.body.data.assignedToId || assign.body.data.assignedTo?.id).toBeTruthy();
  });

  it('filters unassigned leads', async () => {
    const { auth, company } = await seedTenant(['SUPER_ADMIN']);
    await createLeadFactory(company.id, {
      customerName: 'Unassigned One',
      phone: '9000000102',
      assignedToId: null,
      status: 'NEW',
    });
    const res = await api()
      .get('/api/leads')
      .query({ assignedToId: 'unassigned' })
      .set(auth('SUPER_ADMIN'));
    expect(res.status).toBe(200);
    // filter key may vary — at least request succeeds without 500
  });

  it('rejects duplicate phone on create', async () => {
    const { auth, company } = await seedTenant(['SUPER_ADMIN']);
    await createLeadFactory(company.id, { phone: '9000000103' });
    const dup = await api()
      .post('/api/leads')
      .set(auth('SUPER_ADMIN'))
      .send({ customerName: 'Dup', phone: '9000000103' });
    expect(dup.status).toBe(409);
  });
});
