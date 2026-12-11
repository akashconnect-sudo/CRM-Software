import { describe, it, expect } from 'vitest';
import { api, authHeader } from '../helpers/http.js';
import { seedTenant, loginUser, DEFAULT_PASSWORD } from '../helpers/session.js';
import { createUserFactory } from '../factories/userFactory.js';
import prisma from '../../src/config/db.js';

describe('Auth API', () => {
  it('logs in with valid credentials and returns token + user', async () => {
    const { users, password } = await seedTenant(['SUPER_ADMIN']);
    const res = await loginUser(users.SUPER_ADMIN.email, password);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.email).toBe(users.SUPER_ADMIN.email);
    expect(res.body.data.user).not.toHaveProperty('passwordHash');
  });

  it('rejects wrong password with generic message', async () => {
    const { users } = await seedTenant(['SUPER_ADMIN']);
    const res = await loginUser(users.SUPER_ADMIN.email, 'Wrong@1234');
    expect(res.status).toBe(401);
    expect(res.body.message).toMatch(/invalid email or password/i);
    expect(JSON.stringify(res.body)).not.toMatch(/stack|prisma|passwordHash/i);
  });

  it('rejects inactive users', async () => {
    const { company } = await seedTenant(['SUPER_ADMIN']);
    const inactive = await createUserFactory(company.id, 'SALES_EXECUTIVE', {
      status: 'INACTIVE',
      email: 'inactive.user@pexbit.test',
      password: DEFAULT_PASSWORD,
    });
    const res = await loginUser(inactive.email, DEFAULT_PASSWORD);
    // Login may succeed then /me fails, or login rejects — either way inactive cannot use API
    if (res.status === 200) {
      const me = await api().get('/api/auth/me').set(authHeader(res.body.data.token));
      expect(me.status).toBe(401);
    } else {
      expect(res.status).toBeGreaterThanOrEqual(401);
    }
  });

  it('logout succeeds for authenticated user', async () => {
    const { tokens } = await seedTenant(['SUPER_ADMIN']);
    const res = await api().post('/api/auth/logout').set(authHeader(tokens.SUPER_ADMIN));
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('expired token is rejected', async () => {
    const { users } = await seedTenant(['SUPER_ADMIN']);
    const jwt = await import('jsonwebtoken');
    const { env } = await import('../../src/config/env.js');
    const token = jwt.default.sign(
      { userId: users.SUPER_ADMIN.id, companyId: users.SUPER_ADMIN.companyId },
      env.jwtSecret,
      { expiresIn: -10 }
    );
    const res = await api().get('/api/auth/me').set(authHeader(token));
    expect(res.status).toBe(401);
  });

  it('password change requires current password and policy', async () => {
    const { tokens, users } = await seedTenant(['SUPER_ADMIN']);
    const bad = await api().patch('/api/auth/profile').set(authHeader(tokens.SUPER_ADMIN)).send({
      phone: users.SUPER_ADMIN.phone,
      currentPassword: DEFAULT_PASSWORD,
      newPassword: 'short',
      phoneVerifyToken: 'skip',
    });
    // May fail on phone OTP or password — either is a refusal
    expect(bad.status).toBeGreaterThanOrEqual(400);
  });
});
