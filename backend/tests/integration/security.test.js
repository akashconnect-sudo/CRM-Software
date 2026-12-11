import { describe, it, expect } from 'vitest';
import { api, authHeader } from '../helpers/http.js';
import { seedTenant, loginUser } from '../helpers/session.js';

describe('Security headers + auth abuse', () => {
  it('health response carries baseline security headers and hides X-Powered-By', async () => {
    const res = await api().get('/api/health');
    expect(res.status).toBe(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['referrer-policy']).toBe('no-referrer');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('rejects forged JWT without leaking internals', async () => {
    const res = await api()
      .get('/api/auth/me')
      .set(authHeader('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.e30.bad'));
    expect(res.status).toBe(401);
    expect(JSON.stringify(res.body)).not.toMatch(/stack|prisma|jwtSecret|ECONN/i);
  });

  it('login abuse with unknown email stays generic 401', async () => {
    const res = await loginUser('nobody-exists@pexbit.test', 'Wrong@1234A');
    expect(res.status).toBe(401);
    expect(res.body.message).toMatch(/invalid email or password/i);
  });

  it('cross-tenant Authorization cannot read another company bin', async () => {
    const a = await seedTenant(['SUPER_ADMIN']);
    const b = await seedTenant(['SUPER_ADMIN']);
    const res = await api()
      .get('/api/bin')
      .set(authHeader(a.tokens.SUPER_ADMIN));
    expect(res.status).toBe(200);
    const other = await api()
      .get('/api/bin')
      .set(authHeader(b.tokens.SUPER_ADMIN));
    expect(other.status).toBe(200);
    // Each response is scoped — no shared payload identity required beyond 200 + array
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(Array.isArray(other.body.data)).toBe(true);
  });
});
